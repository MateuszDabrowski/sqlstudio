#!/usr/bin/env node
'use strict';
/*
 * sf-mce-sql.js - checks, fixes and formats SQL for Marketing Cloud Engagement (MCE) Query Activities.
 *
 * It runs SQL Studio's own linter, fixer and formatter (scripts/lib), so a query is judged by the rules found
 * on real MCE orgs, and not by a list of tips. Plain Node, no packages, no network.
 *
 *   node sf-mce-sql.js check  [file] [--schema schema.json] [--target Name] [--action update|append|overwrite] [--json]
 *   node sf-mce-sql.js fix    [file] [--schema schema.json] [--target Name] [--action update|append|overwrite] [--json] [--write]
 *   node sf-mce-sql.js format [file] [--json] [--write]
 *   node sf-mce-sql.js doc    [file] [--schema schema.json] [--target Name] [--action update|append|overwrite] [--json]
 *
 * Without a file the query is read from standard input. The schema file lists Data Extensions and their
 * fields (see the schema section of SKILL.md). System Data Views are known without one.
 *
 * Exit codes: 0 when the query has no error left, 1 when an error is left (check and fix), 2 when the command
 * line, the file or the schema file is wrong.
 */
var fs = require('fs');
var path = require('path');

var LIB_DIR = path.join(__dirname, 'lib');

/* MCE061 (a table that is not in the schema) is always off, as it is in the app: a schema that lists only some Data
 * Extensions would make every other one look unknown. MCE072 and MCE073 report unknown tables instead, and only when the
 * schema file says it lists every Data Extension of the Business Unit (isListComplete). */
var UNKNOWN_TABLE_RULE = 'MCE061';

var USAGE = [
    'Usage: node sf-mce-sql.js <check|fix|format|doc> [file] [options]',
    '',
    '  check   List what MCE or SQL Server would refuse, and what returns something you did not mean.',
    '  fix     Apply the fixes that are safe, print the query, and list the findings left.',
    '  format  Lay the query out in the author\'s style, or say why it could not.',
    '  doc     Print the query as a Markdown document: its sources, joins, filters and output columns, as SQL Studio\'s Document does.',
    '',
    'Options:',
    '  --schema <file.json>  Data Extensions and their fields, so unknown tables, unknown columns and type checks run.',
    '  --target <name>       The Data Extension the query writes to. Needs --schema to compare its fields.',
    '  --action <action>     update, append or overwrite: the Query Activity\'s data action. MCE050 needs it, as MCE saves a query that reads its own target only with Update.',
    '  --json                Print JSON instead of text.',
    '  --write               fix and format: write the result back to the file instead of printing the query.',
    '  --help                Print this text.',
    '',
    'Without a file, the query is read from standard input.'
].join('\n');

/**
 * @function fail
 * @description Ends the run with a message on standard error and exit code 2, the code for a wrong command line,
 *   file or schema. It throws a marked error that main catches, so a test can call the pieces without exiting.
 * @param {string} message
 * @throws {Error} Always, with isUsage set.
 */
function fail(message) {
    var error = new Error(message);
    error.isUsage = true;
    throw error;
};

/**
 * @function readAction
 * @description Reads a data action of a Query Activity, in any case.
 * @param {*} value - update, append or overwrite.
 * @returns {?string} Update, Append or Overwrite, or null for anything else.
 */
function readAction(value) {
    var words = {
        update: 'Update',
        append: 'Append',
        overwrite: 'Overwrite'
    };
    return typeof value === 'string' && words[value.trim().toLowerCase()] ? words[value.trim().toLowerCase()] : null;
};

/**
 * @function parseArgs
 * @description Reads the command line.
 * @param {string[]} argv - The arguments after the script's name.
 * @returns {{command: string, file: ?string, schemaPath: ?string, target: ?string, action: ?string, isJson: boolean, isWrite: boolean, isHelp: boolean}}
 * @throws {Error} With isUsage set, for an unknown command or option, or a missing value.
 */
function parseArgs(argv) {
    var parsed = {
        command: '',
        file: null,
        schemaPath: null,
        target: null,
        action: null,
        isJson: false,
        isWrite: false,
        isHelp: false
    };
    for (var i = 0; i < argv.length; i++) {
        var arg = argv[i];
        if (arg === '--json') {
            parsed.isJson = true;
        } else if (arg === '--write') {
            parsed.isWrite = true;
        } else if (arg === '--help' || arg === '-h') {
            parsed.isHelp = true;
        } else if (arg === '--schema' || arg === '--target' || arg === '--action') {
            i += 1;
            if (i >= argv.length || argv[i].indexOf('--') === 0) fail(arg + ' needs a value.');
            if (arg === '--schema') {
                parsed.schemaPath = argv[i];
            } else if (arg === '--action') {
                parsed.action = readAction(argv[i]);
                if (!parsed.action) fail('--action must be update, append or overwrite.');
            } else {
                parsed.target = argv[i];
            };
        } else if (arg.indexOf('--') === 0) {
            fail('Unknown option ' + arg + '.\n\n' + USAGE);
        } else if (!parsed.command) {
            parsed.command = arg;
        } else if (parsed.file === null) {
            parsed.file = arg;
        } else {
            fail('One file at most, got a second: ' + arg + '.');
        };
    };
    if (!parsed.isHelp) {
        if (['check', 'fix', 'format', 'doc'].indexOf(parsed.command) === -1) {
            fail((parsed.command ? 'Unknown command ' + parsed.command + '.' : 'No command.') + '\n\n' + USAGE);
        };
        if (parsed.isWrite && (parsed.command === 'check' || parsed.command === 'doc' || !parsed.file)) {
            fail('--write works with fix and format, and needs a file to write to.');
        };
        if ((parsed.target || parsed.action) && parsed.command === 'format') {
            fail('--target and --action belong to check and fix.');
        };
    };
    return parsed;
};

/**
 * @function loadTools
 * @description Loads SQL Studio's data and tools from scripts/lib. The data file sets window.SQLStudioSQL, so a
 *   window is made for it and kept: the linter and the formatter read that object when they run (the dates of the
 *   Data Views, the function names to write in capitals), as they do in the app.
 * @returns {{tools: Object, data: Object}}
 */
function loadTools() {
    if (!global.window) global.window = {};
    require(path.join(LIB_DIR, 'sqlstudio-sql-data.js'));
    var tools = require(path.join(LIB_DIR, 'sqlstudio-sql-tools.js'));
    return {
        tools: tools,
        data: global.window.SQLStudioSQL
    };
};

/**
 * @function readStandardInput
 * @description Reads standard input to its end, a piece at a time. A pipe that has no data yet answers EAGAIN when the
 *   process that writes it set it to not block, so the read waits 10 ms and tries again. fs.readFileSync(0) threw
 *   there, and a query of 109 KB piped in failed now and then (the verification of the lint round, 2026-10-14).
 * @returns {string} The text, read as UTF-8.
 */
function readStandardInput() {
    var chunks = [];
    var buffer = Buffer.alloc(65536);
    var pause = new Int32Array(new SharedArrayBuffer(4));
    for (;;) {
        var count;
        try {
            count = fs.readSync(0, buffer, 0, buffer.length, null);
        } catch (e) {
            if (e.code === 'EAGAIN') {
                Atomics.wait(pause, 0, 0, 10);
                continue;
            };
            if (e.code === 'EOF') break;
            throw e;
        };
        if (count === 0) break;
        chunks.push(Buffer.from(buffer.subarray(0, count)));
    };
    return Buffer.concat(chunks).toString('utf8');
};

/**
 * @function readQuery
 * @description Reads the query from a file, or from standard input when no file is given. A byte order mark is
 *   dropped. An empty query is refused, as there is nothing to check.
 * @param {?string} file - A path, or null for standard input.
 * @returns {string}
 * @throws {Error} With isUsage set, when the file cannot be read or the query is empty.
 */
function readQuery(file) {
    var text;
    if (file) {
        try {
            text = fs.readFileSync(file, 'utf8');
        } catch (e) {
            fail('Cannot read ' + file + ': ' + e.message);
        };
    } else {
        if (process.stdin.isTTY) {
            fail('Give a file, or pipe the query in: node sf-mce-sql.js check query.sql');
        };
        try {
            text = readStandardInput();
        } catch (e) {
            fail('Cannot read the query from standard input: ' + e.message);
        };
    };
    text = text.replace(/^﻿/, '');
    if (!text.trim()) {
        fail('The query is empty.');
    };
    return text;
};

/**
 * @function readSchemaSpec
 * @description Reads and checks a schema file. The file is either an array of Data Extensions, or an object:
 *   { dataExtensions: [...], target, action, isListComplete, isParentBusinessUnit }. A Data Extension is { name, fields,
 *   isShared }, and a field is { name, type, length, precision, scale, isPrimaryKey, isNullable }. Only doc reads the rest, when
 *   the file has it: a Data Extension's folder (its path as text), description, isSendable, sendableField and
 *   sendableSubscriberField, and a field's ordinal (a number) and defaultValue (a text, or a number written as its text). Each
 *   may be null for none.
 * @param {string} file - Path of the JSON file.
 * @returns {{dataExtensions: Object[], target: ?string, action: ?string, isListComplete: boolean, isParentBusinessUnit: ?boolean}}
 * @throws {Error} With isUsage set, naming the entry that is wrong.
 */
function readSchemaSpec(file) {
    var json;
    try {
        json = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
    } catch (e) {
        fail('Cannot read the schema file ' + file + ': ' + e.message);
    };
    var spec = Array.isArray(json) ? { dataExtensions: json } : json;
    if (!spec || typeof spec !== 'object' || !Array.isArray(spec.dataExtensions)) {
        fail('The schema file needs a "dataExtensions" array, or to be that array.');
    };
    spec.dataExtensions.forEach(function (de, i) {
        var label = 'dataExtensions[' + i + ']';
        if (!de || typeof de.name !== 'string' || !de.name.trim()) fail(label + ' needs a "name".');
        if (de.fields !== undefined && !Array.isArray(de.fields)) fail(label + ' (' + de.name + '): "fields" must be an array.');
        (de.fields || []).forEach(function (field, j) {
            if (!field || typeof field.name !== 'string' || !field.name.trim()) {
                fail(label + ' (' + de.name + '): fields[' + j + '] needs a "name".');
            };
            if (field.type !== undefined && typeof field.type !== 'string') {
                fail(label + ' (' + de.name + '): the "type" of field ' + field.name + ' must be a text, such as "Text" or "Date".');
            };
            if (field.ordinal !== undefined && field.ordinal !== null && typeof field.ordinal !== 'number') {
                fail(label + ' (' + de.name + '): the "ordinal" of field ' + field.name + ' must be a number, its place in the Data Extension.');
            };
            if (field.defaultValue !== undefined && field.defaultValue !== null && ['string', 'number', 'boolean'].indexOf(typeof field.defaultValue) === -1) {
                fail(label + ' (' + de.name + '): the "defaultValue" of field ' + field.name + ' must be a text or a number.');
            };
        });
        ['folder', 'description', 'sendableField', 'sendableSubscriberField'].forEach(function (key) {
            if (de[key] !== undefined && de[key] !== null && typeof de[key] !== 'string') fail(label + ' (' + de.name + '): "' + key + '" must be a text.');
        });
        if (de.isSendable !== undefined && de.isSendable !== null && typeof de.isSendable !== 'boolean') {
            fail(label + ' (' + de.name + '): "isSendable" must be true or false.');
        };
    });
    return {
        dataExtensions: spec.dataExtensions,
        target: typeof spec.target === 'string' && spec.target.trim() ? spec.target.trim() : null,
        action: readAction(spec.action),
        isListComplete: spec.isListComplete === true,
        isParentBusinessUnit: typeof spec.isParentBusinessUnit === 'boolean' ? spec.isParentBusinessUnit : null
    };
};

/**
 * @function dataViewTables
 * @description The System Data Views as schema tables, built as the app builds them, so every rule that reads a
 *   Data View's fields (types, time zones, the Numbers that may not fit) sees what it sees in the app.
 * @param {Object} data - The SQL data.
 * @returns {Object[]}
 */
function dataViewTables(data) {
    return (data.dataViews || []).map(function (view) {
        return {
            name: view.name,
            key: view.name,
            kind: 'dataview',
            description: view.description || '',
            docs: view.docs || null,
            alias: view.alias || '',
            fields: view.fields || []
        };
    });
};

/**
 * @function dataExtensionTable
 * @description Turns one Data Extension of the schema file into a schema table. A Data Extension with no fields
 *   listed gets fields null, which means "not loaded" to the rules: they check its name and leave its columns alone.
 * @param {Object} de - { name, fields, isShared } from the schema file.
 * @param {boolean} [isDoc] - True for doc, which alone gets the folder, the description and the send relationship.
 * @returns {Object}
 */
function dataExtensionTable(de, isDoc) {
    var fields = (de.fields || []).map(function (field) {
        var entry = {
            name: field.name,
            type: field.type || 'Text',
            length: typeof field.length === 'number' ? field.length : null,
            scale: typeof field.scale === 'number' ? field.scale : null,
            isPrimaryKey: field.isPrimaryKey === true,
            isNullable: field.isNullable !== false
        };
        if (typeof field.precision === 'number') entry.precision = field.precision;
        if (typeof field.ordinal === 'number') entry.ordinal = field.ordinal;
        if (field.defaultValue !== undefined && field.defaultValue !== null) entry.defaultValue = String(field.defaultValue);
        return entry;
    });
    var table = {
        name: de.name,
        key: de.name,
        kind: 'de',
        isShared: de.isShared === true,
        hasDetails: fields.length > 0,
        fields: fields.length ? fields : null
    };
    /* What doc writes of a Data Extension, for doc alone: the joins of check and fix read a send relationship, and one with no
     * fields listed would wait for details that never come. The folder's path stands in for its id, as doc reads it back (runDoc),
     * and is a shared one's own path, as the parent's list gives it in SQL Studio. */
    if (!isDoc) return table;
    if (typeof de.folder === 'string' && de.folder.trim()) {
        table.categoryId = de.folder.trim();
        if (table.isShared) table.folderPath = de.folder.trim();
    };
    if (typeof de.description === 'string') table.description = de.description;
    if (typeof de.isSendable === 'boolean') table.isSendable = de.isSendable;
    if (typeof de.sendableField === 'string') table.sendableField = de.sendableField;
    if (typeof de.sendableSubscriberField === 'string') table.sendableSubscriberField = de.sendableSubscriberField;
    return table;
};

/**
 * @function buildContext
 * @description Builds what lint and fixAll take: the schema, the target and the options. Without a schema file the
 *   schema holds the Data Views alone, and the unknown-table rules stay off. With one, its Data Extensions join
 *   the Data Views, and the unknown-column and type rules run for the Data Extensions that list fields. When the
 *   file says it lists every Data Extension of the Business Unit, the unknown-table rules (MCE072, MCE073) run too.
 * @param {Object} lib - From loadTools.
 * @param {?Object} spec - From readSchemaSpec, or null.
 * @param {?string} target - The --target name, if any.
 * @param {?string} [action] - The --action, Update, Append or Overwrite, if any: the schema file's "action" when it is left out.
 * @param {boolean} [isDoc] - True for doc (dataExtensionTable).
 * @returns {Object} { schema, targetKey, targetName, targetAction, options }: the target's name is its key too, as the schema file
 *   keys a Data Extension by its name, and MCE050 compares the name when the file does not list the target. Without an action
 *   MCE050 is a warning, as MCE saves a query that reads its own target only with Update.
 */
function buildContext(lib, spec, target, action, isDoc) {
    var tables = dataViewTables(lib.data);
    if (spec) {
        spec.dataExtensions.forEach(function (de) { tables.push(dataExtensionTable(de, isDoc)); });
    };
    var schema = lib.tools.buildIndex({ tables: tables });
    var options = {
        disabled: [UNKNOWN_TABLE_RULE],
        isRunTarget: true
    };
    if (spec) {
        schema.isDataExtensionListLoaded = spec.isListComplete;
        schema.isDataExtensionListComplete = spec.isListComplete;
        if (spec.isParentBusinessUnit !== null) options.isParentBusinessUnit = spec.isParentBusinessUnit;
    };
    var targetName = target || (spec ? spec.target : null);
    return {
        schema: schema,
        targetKey: targetName,
        targetName: targetName,
        targetAction: action || (spec ? spec.action : null) || null,
        options: options
    };
};

/**
 * @function oneLine
 * @description Folds a message onto one line.
 * @param {string} text
 * @returns {string}
 */
function oneLine(text) {
    return String(text).replace(/\s+/g, ' ').trim();
};

/**
 * @function describeFixes
 * @description Sorts the fixes of a finding for the reader. "fix" applies a finding's first fix when it is safe and
 *   not opted out of Fix all. A safe fix that "fix" leaves to the reader throws information away, or is not the
 *   first choice. A fix that is not safe changes what the query returns, or guesses what was meant.
 * @param {Object} finding - A lint finding.
 * @returns {Array<{title: string, isSafe: boolean, isInFixAll: boolean, appliedByFix: boolean}>}
 */
function describeFixes(finding) {
    return (finding.fixes || []).map(function (fix, index) {
        return {
            title: fix.title,
            isSafe: fix.isSafe === true,
            isInFixAll: fix.isInFixAll !== false,
            appliedByFix: index === 0 && fix.isSafe === true && fix.isInFixAll !== false
        };
    });
};

/**
 * @function summarise
 * @description Turns lint findings into plain objects with the fixes sorted, and counts them by severity.
 * @param {Object[]} findings - From lint.
 * @returns {{findings: Object[], errorCount: number, warningCount: number, infoCount: number}}
 */
function summarise(findings) {
    var counts = {
        error: 0,
        warning: 0,
        info: 0
    };
    var items = findings.map(function (f) {
        if (Object.prototype.hasOwnProperty.call(counts, f.severity)) counts[f.severity] += 1;
        return {
            id: f.id,
            severity: f.severity,
            message: oneLine(f.message),
            line: f.line,
            col: f.col,
            endLine: f.endLine,
            endCol: f.endCol,
            fixes: describeFixes(f),
            action: f.action ? f.action.title : null
        };
    });
    return {
        findings: items,
        errorCount: counts.error,
        warningCount: counts.warning,
        infoCount: counts.info
    };
};

/**
 * @function typeFamily
 * @description Groups a Data Extension field type or an inferred column type with those it converts to, as MCE017
 *   does: Text, Email, EmailAddress, Phone and Locale are text, Number and Decimal are numbers.
 * @param {?string} type
 * @returns {?string} 'text', 'number', 'date', 'boolean', or null when the type is not known.
 */
function typeFamily(type) {
    var lower = String(type || '').toLowerCase();
    if (['text', 'email', 'emailaddress', 'phone', 'locale'].indexOf(lower) !== -1) return 'text';
    if (lower === 'number' || lower === 'decimal') return 'number';
    if (lower === 'date' || lower === 'boolean') return lower;
    return null;
};

/**
 * @function isTextType
 * @description Tells whether a field type holds text that has a length: Text, Email, EmailAddress or Phone.
 * @param {?string} type
 * @returns {boolean}
 */
function isTextType(type) {
    return ['text', 'email', 'emailaddress', 'phone'].indexOf(String(type || '').toLowerCase()) !== -1;
};

/**
 * @function sourceFieldOf
 * @description Finds the field a select item reads when the item is a plain reference to one (extractColumns gives a
 *   source column for those and for no expression). The qualifier names a table by its alias or its name. With no
 *   qualifier the query must read one table and nothing else. A column of a derived table has no field here.
 * @param {Object} lib - From loadTools.
 * @param {Object} context - From buildContext.
 * @param {Object} parsed - The parse of the query.
 * @param {Object} item - An item of extractColumns.
 * @returns {?{table: Object, field: Object}} Null when the item reads no field of a known table.
 */
function sourceFieldOf(lib, context, parsed, item) {
    if (!item || !item.sourceColumn) return null;
    var entries = parsed.from.filter(function (f) { return f.kind === 'table' && f.name; });
    var entry = null;
    if (item.sourceTable) {
        var wanted = String(item.sourceTable).toLowerCase();
        entries.forEach(function (f) {
            if (entry) return;
            if (f.alias && String(f.alias).toLowerCase() === wanted) entry = f;
        });
        entries.forEach(function (f) {
            if (entry || f.alias) return;
            if (String(f.name).replace(/^\[|\]$/g, '').toLowerCase() === wanted) entry = f;
        });
    } else if (entries.length === 1 && parsed.from.length === 1) {
        entry = entries[0];
    };
    if (!entry) return null;
    var table = lib.tools.fieldCheckTable(context.schema.byName, entry);
    if (!table || !table.fields) return null;
    var wantedField = String(item.sourceColumn).toLowerCase();
    var found = table.fields.filter(function (f) { return String(f.name).toLowerCase() === wantedField; })[0];
    return found ? { table: table, field: found } : null;
};

/**
 * @function isRequiredField
 * @description Tells whether a field of the target has to be filled: it is not nullable, or it is the primary key.
 * @param {Object} field - A field of the schema.
 * @returns {boolean}
 */
function isRequiredField(field) {
    return field.isNullable === false || field.isPrimaryKey === true;
};

/**
 * @function targetReport
 * @description Compares the query's output columns with the fields of the target Data Extension, by name as MCE maps
 *   them, as the Save As panel of SQL Studio does. These are reported:
 *   - a column that is not a field of the target, a warning: MCE ignores it;
 *   - a required field (not nullable, or the primary key) that no column fills, an error;
 *   - a column of known type (a plain reference to a field) in a Number, Date or Boolean field of another type, a warning.
 *     inferColumnTypes gives no type for Text and for unknown alike, so a column with none is read through its source
 *     field (sourceFieldOf): a Text field into a Number field is reported too (the rules audit, 2026-10-14);
 *   - a column that is a plain reference to a text field longer than the target's Text field, a warning: it can hold
 *     values longer than the target field. A Phone field of a Data Extension with no length in the schema holds 50
 *     characters and an EmailAddress field 254 (textFieldLength). Nothing is claimed about what MCE does with such a value;
 *   - a column that is a text literal which is no number, in a Number or Decimal field, a warning: every row fails and
 *     the run with it (round 3 org tests D13 and G11). A text field in such a field is the third kind above, and says
 *     that one value which is no number fails the run;
 *   - a column that is a STRING_AGG list, in a Text field with a length, a warning: a list longer than the field fails the
 *     run (round 3 org tests G05 and C15b);
 *   - a text field in a Date field, a warning: one value that the session cannot read as a date fails the run, as MCE's session
 *     reads dates month first (round 2 org test D17). A text literal that reads as no date that way, in a Date field, is a
 *     warning too: every row fails;
 *   - a NULL (a NULL constant, or a CAST or CONVERT of one) in a field that is required or the primary key, a warning: every row
 *     fails, with "Cannot insert a NULL value into a non-nullable column." in the Action Log (round 2 org tests D11 and D22).
 *   A computed column has no known length, so its length is left to the reader.
 * @param {Object} lib - From loadTools.
 * @param {string} sql - The query.
 * @param {Object} context - From buildContext.
 * @returns {?{name: string, isFound: boolean, notes: Array<{severity: string, message: string}>}} Null when no target is named.
 */
function targetReport(lib, sql, context) {
    if (!context.targetKey) return null;
    var name = context.targetKey;
    var table = context.schema.byName[String(name).toLowerCase()];
    if (!table || table.kind === 'dataview') {
        return {
            name: name,
            isFound: false,
            notes: [{
                severity: 'info',
                message: name + ' is not in the schema file, so its fields were not compared with the select list.'
            }]
        };
    };
    if (!table.fields) {
        return {
            name: name,
            isFound: false,
            notes: [{
                severity: 'info',
                message: name + ' is in the schema file with no fields, so its fields were not compared with the select list.'
            }]
        };
    };
    var extraction = lib.tools.extractColumns(sql, context.schema);
    var types = lib.tools.inferColumnTypes(sql, context.schema);
    var parsed = lib.tools.parse(sql, context.schema);
    /* What text each column can put into a field: a text field, a text literal or a STRING_AGG list, one for each column. */
    var sources = lib.tools.inferTextSources(sql, context.schema);
    /* Which columns are a NULL constant. */
    var nullColumns = lib.tools.inferNullColumns(sql, context.schema);
    /* With a star in the select list the items and the columns no longer line up, so the lengths are not compared. */
    var isAligned = extraction.items.length === extraction.columns.length;
    var fieldsByName = {};
    table.fields.forEach(function (f) { fieldsByName[f.name.toLowerCase()] = f; });
    var outputNames = {};
    var notes = [];
    extraction.columns.forEach(function (column, i) {
        if (!column) return;
        outputNames[column.toLowerCase()] = true;
        var field = fieldsByName[column.toLowerCase()];
        if (!field) {
            notes.push({
                severity: 'warning',
                message: 'Column ' + column + ' is not a field of ' + name + '. MCE ignores it.'
            });
            return;
        };
        var columnType = types[i] ? types[i].type : null;
        /* No type is Text or unknown: a plain reference to a text field of a known table is Text. */
        if (!columnType && isAligned) {
            var textSource = sourceFieldOf(lib, context, parsed, extraction.items[i]);
            if (textSource && typeFamily(textSource.field.type) === 'text') columnType = textSource.field.type;
        };
        var fieldFamily = typeFamily(field.type);
        if (columnType && fieldFamily && fieldFamily !== 'text' && typeFamily(columnType) !== fieldFamily) {
            /* Text into a Number or Decimal field fails the run when one value is no number (round 3 org tests D13 and G11). */
            var isTextToNumber = fieldFamily === 'number' && typeFamily(columnType) === 'text';
            /* Text into a Date field fails the run on one value the session cannot read as a date: it reads dates month first (round 2 org test D17). */
            var isTextToDate = fieldFamily === 'date' && typeFamily(columnType) === 'text';
            notes.push({
                severity: 'warning',
                message: 'Column ' + column + ' is a ' + columnType + ' in the query and the field in ' + name + ' is ' + field.type + '. ' +
                    (isTextToNumber ? 'One value that is not a number fails the whole run.' :
                        (isTextToDate ? 'One value that the session cannot read as a date fails the whole run, as it reads dates month first. Convert it in the query with TRY_CONVERT(DATE, x, style), which returns NULL for a value it cannot read.' : 'Check that every value converts.'))
            });
        };
        /* A NULL in a field that cannot be empty fails every row, and the run with it (round 2 org tests D11 and D22). */
        if (nullColumns[i] && isRequiredField(field)) {
            notes.push({
                severity: 'warning',
                message: 'Column ' + column + ' is NULL and the field in ' + name + ' is ' + (field.isPrimaryKey === true ? 'the primary key' : 'required') + '. Every row fails, and the run with it.'
            });
        };
        var known = sources[i];
        /* A text that MCE's session cannot read as a date, in a Date field, fails every row, and the run with it (round 2 org test D17). */
        if (known && known.kind === 'literal' && fieldFamily === 'date' && String(field.type).toLowerCase() === 'date' && !lib.tools.readsAsDate(known.text)) {
            notes.push({
                severity: 'warning',
                message: 'Column ' + column + ' is a text that reads as no date to MCE, whose session reads dates month first, and the field in ' + name + ' is Date. Every row fails, and the run with it.'
            });
        };
        /* A text that is no number in a Number or Decimal field fails every row, and so does the run (round 3 org tests D13 and G11). */
        if (known && known.kind === 'literal' && fieldFamily === 'number' && !lib.tools.isNumericText(known.text, field.type)) {
            /* A number of the other kind, as 1.5 for a Number field, an int, or a blank text for a Decimal field, fails as well. */
            notes.push({
                severity: 'warning',
                message: 'Column ' + column + (lib.tools.isNumericText(known.text) ?
                    ' is a text that the ' + field.type + ' field in ' + name + ' does not take, as ' + (String(field.type).toLowerCase() === 'number' ? 'it holds a whole number.' : 'it takes no blank text.') :
                    ' is a text that is no number and the field in ' + name + ' is ' + field.type + '.') + ' Every row fails, and the run with it.'
            });
        };
        /* A STRING_AGG list past the length of a Text field fails the run (round 3 org tests G05 and C15b). */
        if (known && known.kind === 'stringAgg' && String(field.type).toLowerCase() === 'text' && typeof field.length === 'number' && field.length > 0) {
            notes.push({
                severity: 'warning',
                message: 'Column ' + column + ' is a STRING_AGG list and the field in ' + name + ' is Text(' + field.length + '). A list longer than the field fails the whole run.'
            });
        };
        if (isAligned && String(field.type).toLowerCase() === 'text' && typeof field.length === 'number') {
            var source = sourceFieldOf(lib, context, parsed, extraction.items[i]);
            /* A Phone and an EmailAddress field of a Data Extension with no length in the schema hold 50 and 254 characters (textFieldLength). */
            var sourceLength = source && isTextType(source.field.type) ? lib.tools.textFieldLength(source.field, source.table.kind === 'dataview') : 0;
            if (sourceLength > field.length) {
                notes.push({
                    severity: 'warning',
                    message: 'Column ' + column + ' reads ' + source.table.name + '.' + source.field.name + ', ' + source.field.type + '(' + sourceLength + '), and the field in ' + name + ' is Text(' + field.length + '). The column can hold values longer than the field.'
                });
            };
        };
    });
    table.fields.forEach(function (field) {
        if (isRequiredField(field) && !outputNames[field.name.toLowerCase()]) {
            notes.push({
                severity: 'error',
                message: 'Field ' + field.name + ' of ' + name + ' is ' + (field.isPrimaryKey === true ? 'the primary key' : 'required') + ' and no column of the select list fills it.'
            });
        };
    });
    return {
        name: name,
        isFound: true,
        notes: notes
    };
};

/**
 * @function addTargetCounts
 * @description Adds the notes of the target comparison to the counts of a summary, so the summary line and the exit
 *   code count a target error as an error and a target warning as a warning.
 * @param {{errorCount: number, warningCount: number, infoCount: number}} summary - From summarise, changed in place.
 * @param {?{notes: Array<{severity: string}>}} target - From targetReport.
 */
function addTargetCounts(summary, target) {
    if (!target) return;
    target.notes.forEach(function (note) {
        if (note.severity === 'error') summary.errorCount += 1;
        if (note.severity === 'warning') summary.warningCount += 1;
        if (note.severity === 'info') summary.infoCount += 1;
    });
};

/**
 * @function findingLine
 * @description One finding as a line of text: Ln L, Col C  MCEnnn  severity  message.
 * @param {{id: string, severity: string, message: string, line: number, col: number}} f
 * @returns {string}
 */
function findingLine(f) {
    return 'Ln ' + f.line + ', Col ' + f.col + '  ' + f.id + '  ' + f.severity + '  ' + f.message;
};

/**
 * @function isAppliedByFix
 * @description Tells whether the fix command applies a fix: it is the finding's first, safe and in Fix all.
 * @param {{appliedByFix: boolean}} fix - From describeFixes.
 * @returns {boolean}
 */
function isAppliedByFix(fix) {
    return fix.appliedByFix;
};

/**
 * @function isLeftToYou
 * @description Tells whether a fix is safe and the fix command still leaves it to the reader.
 * @param {{isSafe: boolean, appliedByFix: boolean}} fix - From describeFixes.
 * @returns {boolean}
 */
function isLeftToYou(fix) {
    return fix.isSafe && !fix.appliedByFix;
};

/**
 * @function isUnsafe
 * @description Tells whether a fix changes what the query returns, or guesses what was meant.
 * @param {{isSafe: boolean}} fix - From describeFixes.
 * @returns {boolean}
 */
function isUnsafe(fix) {
    return !fix.isSafe;
};

/**
 * @function fixLines
 * @description Lists the fixes of all findings in three groups: the safe ones "fix" applies, the safe ones it leaves
 *   to the reader, and the ones that change the results.
 * @param {Object[]} findings - From summarise.
 * @returns {string[]} Lines of text, empty when no finding has a fix.
 */
function fixLines(findings) {
    var groups = [
        {
            title: 'Safe, applied by the fix command:',
            pick: isAppliedByFix
        },
        {
            title: 'Safe, but the fix command leaves them to you (they drop information, or are a second choice):',
            pick: isLeftToYou
        },
        {
            title: 'Change what the query returns, or guess what you meant. Apply by hand, once you have checked:',
            pick: isUnsafe
        }
    ];
    var lines = [];
    groups.forEach(function (group) {
        var rows = [];
        findings.forEach(function (f) {
            f.fixes.filter(group.pick).forEach(function (fix) {
                rows.push('  ' + f.id + '  Ln ' + f.line + ', Col ' + f.col + '  ' + fix.title);
            });
        });
        if (rows.length) {
            lines.push('');
            lines.push(group.title);
            rows.forEach(function (row) { lines.push(row); });
        };
    });
    return lines;
};

/**
 * @function textReport
 * @description The text a person or Claude reads for check, and for the findings left after fix. The notes of the
 *   target comparison come after the findings, as "Target Name  severity  message", and the summary line counts them.
 * @param {{findings: Object[], errorCount: number, warningCount: number, infoCount: number}} summary - With the target's notes counted in.
 * @param {?Object} target - From targetReport.
 * @returns {string}
 */
function textReport(summary, target) {
    var lines = [];
    summary.findings.forEach(function (f) { lines.push(findingLine(f)); });
    if (target) {
        target.notes.forEach(function (note) {
            lines.push('Target ' + target.name + '  ' + note.severity + '  ' + note.message);
        });
    };
    if (!lines.length) {
        lines.push('No findings.');
    } else {
        lines.push('');
        lines.push(summary.errorCount + ' error' + (summary.errorCount === 1 ? '' : 's') + ', ' + summary.warningCount + ' warning' + (summary.warningCount === 1 ? '' : 's') + ', ' + summary.infoCount + ' info.');
    };
    return lines.concat(fixLines(summary.findings)).join('\n');
};

/**
 * @function runCheck
 * @description The check command: lint the query and compare it with the target, if there is one. The exit code is 1
 *   when a lint error is left, or the target comparison found an error.
 * @param {Object} lib - From loadTools.
 * @param {string} sql - The query.
 * @param {Object} context - From buildContext.
 * @returns {{summary: Object, target: ?Object, exitCode: number}}
 */
function runCheck(lib, sql, context) {
    var summary = summarise(lib.tools.lint(sql, context));
    var target = targetReport(lib, sql, context);
    addTargetCounts(summary, target);
    return {
        summary: summary,
        target: target,
        exitCode: summary.errorCount > 0 ? 1 : 0
    };
};

/**
 * @function runFix
 * @description The fix command: apply every safe fix that Fix all applies, one after the other until none is left,
 *   then lint what came out. A fix that changes results is never applied. A fix that would add a syntax error is
 *   skipped by the tools themselves.
 * @param {Object} lib - From loadTools.
 * @param {string} sql - The query.
 * @param {Object} context - From buildContext.
 * @returns {{sql: string, changed: boolean, appliedCount: number, appliedIds: string[], newCount: number, summary: Object, target: ?Object, exitCode: number}}
 */
function runFix(lib, sql, context) {
    var fixed = lib.tools.fixAll(sql, context);
    var summary = summarise(lib.tools.lint(fixed.sql, context));
    var target = targetReport(lib, fixed.sql, context);
    addTargetCounts(summary, target);
    return {
        sql: fixed.sql,
        changed: fixed.sql !== sql,
        appliedCount: fixed.appliedCount,
        appliedIds: fixed.appliedIds || [],
        newCount: fixed.newCount || 0,
        summary: summary,
        target: target,
        exitCode: summary.errorCount > 0 ? 1 : 0
    };
};

/**
 * @function runFormat
 * @description The format command: lay the query out as SQL Studio's Format does. The formatter leaves a query as it
 *   is, with a reason, when it cannot lay it out without risk (a query that starts with WITH, a construct it does
 *   not model, an unclosed bracket).
 * @param {Object} lib - From loadTools.
 * @param {string} sql - The query.
 * @returns {{sql: string, changed: boolean, isSkipped: boolean, reason: string}}
 */
function runFormat(lib, sql) {
    var result = lib.tools.formatSql(sql);
    /* The formatter ends its text without a line break, and a file ends with one, so the end of the text is left
     * out of the comparison: a file that is laid out already is not "changed". */
    return {
        sql: result.sql,
        changed: result.sql.replace(/\s+$/, '') !== sql.replace(/\s+$/, ''),
        isSkipped: !!result.reason,
        reason: result.reason || ''
    };
};

/**
 * @function skillVersion
 * @description The version the build wrote to scripts/lib/skill-info.json, for the line of provenance of doc. Empty where the
 *   file is not there, as in the source folder, which has no scripts/lib.
 * @returns {string} The version, as 1.5.0, or ''.
 */
function skillVersion() {
    try {
        var version = JSON.parse(fs.readFileSync(path.join(LIB_DIR, 'skill-info.json'), 'utf8')).version;
        return typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version) ? version : '';
    } catch (e) {
        return '';
    };
};

/**
 * @function runDoc
 * @description The doc command: read the query as SQL Studio's Document does and write it as Markdown: the SQL as Format writes it,
 *   the sources with the fields the query uses, the joins and the filters with what each does in the words of the hovers
 *   (the Venn's sentence, the timeline's title and first line with the dates as distances from the run), what a derived table
 *   that SQL Studio wrote is for, the output columns with the type of the field a plain copy takes, the personal data in the
 *   output, a Data View's limits, and a line of provenance with the skill's version. The title is the file's name without its
 *   extension, and "Query" for standard input. With a target and a schema file that lists its fields, each output column
 *   shows the target field it fills, and the Target section lists its fields, what fills the ones the query leaves out and what
 *   the action does with a repeated key. It has no Query Activity, so no name, key, folder or last change, and no Checks: the
 *   findings of Status at the time are the app's, and `check` lists a query's own.
 * @param {Object} lib - From loadTools.
 * @param {string} sql - The query.
 * @param {Object} context - From buildContext.
 * @param {?string} file - The query's file, or null for standard input.
 * @returns {{model: Object, markdown: string}}
 * @throws {Error} With isUsage set, when the query cannot be documented: it does not parse, reads no table, or the text holds
 *   more than one query, which SQL Studio asks to select and the command asks to give one at a time.
 */
function runDoc(lib, sql, context, file) {
    var version = skillVersion();
    var options = {
        title: file ? path.basename(file).replace(/\.[^.]*$/, '') : 'Query',
        at: new Date(),
        producer: 'the sf-mce-sql skill' + (version ? ' ' + version : '')
    };
    if (context.targetName) {
        var table = context.schema.byName[context.targetName.toLowerCase()] || null;
        options.target = {
            name: context.targetName,
            key: table && table.key ? table.key : '',
            action: context.targetAction || '',
            fields: table && table.fields ? table.fields : []
        };
    };
    /* The folders of the schema file are paths already: each stands for itself. */
    options.folderPaths = {};
    context.schema.tables.forEach(function (t) {
        if (t && typeof t.categoryId === 'string') options.folderPaths[t.categoryId] = t.categoryId;
    });
    var model = lib.tools.queryDocument(sql, context.schema, options);
    var several = model.error ? /^The text holds (\d+) queries/.exec(model.error) : null;
    if (several) fail('The text holds ' + several[1] + ' queries. doc documents one: give it each query on its own.');
    if (model.error) fail(model.error);
    return {
        model: model,
        markdown: lib.tools.documentMarkdown(model, '')
    };
};

/**
 * @function withNewline
 * @description Ends a text with one line feed.
 * @param {string} text
 * @returns {string}
 */
function withNewline(text) {
    return text.replace(/\n+$/, '') + '\n';
};

/**
 * @function main
 * @description Runs one command and returns the exit code. Output goes to standard output, a wrong command line to
 *   standard error.
 * @param {string[]} argv - The arguments after the script's name.
 * @returns {number} 0, 1 or 2 as described at the top of the file.
 */
function main(argv) {
    var args;
    try {
        args = parseArgs(argv);
        if (args.isHelp) {
            process.stdout.write(USAGE + '\n');
            return 0;
        };
        var lib = loadTools();
        var sql = readQuery(args.file);
        var spec = args.schemaPath ? readSchemaSpec(args.schemaPath) : null;
        var out = process.stdout;

        if (args.command === 'format') {
            var formatted = runFormat(lib, sql);
            if (args.isWrite && !formatted.isSkipped) fs.writeFileSync(args.file, withNewline(formatted.sql), 'utf8');
            if (args.isJson) {
                out.write(JSON.stringify({
                    command: 'format',
                    sql: formatted.sql,
                    changed: formatted.changed,
                    skipped: formatted.isSkipped,
                    reason: formatted.reason
                }, null, 2) + '\n');
            } else if (args.isWrite && !formatted.isSkipped) {
                out.write((formatted.changed ? 'Formatted ' : 'Already formatted: ') + args.file + '\n');
            } else {
                out.write(withNewline(formatted.sql));
                if (formatted.isSkipped) {
                    out.write('\nFormat left this query as it is: ' + formatted.reason + '\n');
                };
            };
            return 0;
        };

        var context = buildContext(lib, spec, args.target, args.action, args.command === 'doc');
        if (args.command === 'doc') {
            var documented = runDoc(lib, sql, context, args.file);
            out.write(args.isJson ? JSON.stringify({
                command: 'doc',
                markdown: documented.markdown,
                model: documented.model
            }, null, 2) + '\n' : documented.markdown);
            return 0;
        };
        if (args.command === 'check') {
            var checked = runCheck(lib, sql, context);
            if (args.isJson) {
                out.write(JSON.stringify({
                    command: 'check',
                    errorCount: checked.summary.errorCount,
                    warningCount: checked.summary.warningCount,
                    infoCount: checked.summary.infoCount,
                    findings: checked.summary.findings,
                    target: checked.target
                }, null, 2) + '\n');
            } else {
                out.write(textReport(checked.summary, checked.target) + '\n');
            };
            return checked.exitCode;
        };

        var fixed = runFix(lib, sql, context);
        if (args.isWrite && fixed.changed) fs.writeFileSync(args.file, withNewline(fixed.sql), 'utf8');
        if (args.isJson) {
            out.write(JSON.stringify({
                command: 'fix',
                sql: fixed.sql,
                changed: fixed.changed,
                appliedCount: fixed.appliedCount,
                appliedIds: fixed.appliedIds,
                newCount: fixed.newCount,
                errorCount: fixed.summary.errorCount,
                warningCount: fixed.summary.warningCount,
                infoCount: fixed.summary.infoCount,
                findings: fixed.summary.findings,
                target: fixed.target
            }, null, 2) + '\n');
        } else {
            if (!args.isWrite) out.write(withNewline(fixed.sql) + '\n');
            out.write(fixed.appliedCount ?
                'Applied ' + fixed.appliedCount + ' safe fix' + (fixed.appliedCount === 1 ? '' : 'es') + ': ' + fixed.appliedIds.join(', ') + '.' + (args.isWrite ? ' Wrote ' + args.file + '.' : '') + '\n' :
                'No safe fix applied.\n');
            out.write('\nFindings left:\n' + textReport(fixed.summary, fixed.target) + '\n');
        };
        return fixed.exitCode;
    } catch (e) {
        if (e && e.isUsage) {
            process.stderr.write('sf-mce-sql: ' + e.message + '\n');
            return 2;
        };
        process.stderr.write('sf-mce-sql: unexpected error: ' + (e && e.stack ? e.stack : e) + '\n');
        return 2;
    };
};

if (require.main === module) {
    process.exitCode = main(process.argv.slice(2));
};

module.exports = {
    main: main,
    parseArgs: parseArgs,
    loadTools: loadTools,
    readSchemaSpec: readSchemaSpec,
    buildContext: buildContext,
    dataViewTables: dataViewTables,
    dataExtensionTable: dataExtensionTable,
    runCheck: runCheck,
    runFix: runFix,
    runFormat: runFormat,
    runDoc: runDoc,
    targetReport: targetReport,
    textReport: textReport,
    findingLine: findingLine
};
