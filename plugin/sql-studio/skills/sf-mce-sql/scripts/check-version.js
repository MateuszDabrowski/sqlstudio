#!/usr/bin/env node
'use strict';
/*
 * check-version.js - tells the user when a newer sf-mce-sql skill is out. It never blocks the work.
 *
 * It reads the release manifest that SQL Studio's own update badge reads (latest.json in the public repository),
 * takes skill.version from it, and falls back to the manifest's top-level version while the manifest has no
 * "skill" entry. When that version is newer than the one built into this skill (scripts/lib/skill-info.json), it
 * prints one line. In every other case it prints nothing: the same or an older version, no network, a slow
 * answer, a wrong answer. It always exits with 0.
 *
 * How the skill reached the user decides the advice in that line. The build writes it to skill-info.json as "channel":
 * "plugin" for the copy inside the SQL Studio plugin, where the advice is to update the plugin, and "skill" for the
 * copy in the .skill file, where the advice is to download the new file and replace the skill. The field decides, as
 * Claude's chat copies only the skill's own folder into its code sandbox, without the plugin folder around it. A
 * skill-info.json without the field, from an older build, falls back to the folders: the skill's folder under skills/
 * in a folder that holds .claude-plugin/plugin.json is the plugin's.
 *
 * Why the public repository: it changes only when the author promotes a release, so the manifest never announces a
 * skill that the download does not serve yet, and raw.githubusercontent.com has no API rate limit.
 *
 * Usage: node check-version.js
 * SF_MCE_SQL_VERSION_URL replaces the address to read. It is for the tests, which serve a manifest from a local server.
 */
var fs = require('fs');
var http = require('http');
var https = require('https');
var path = require('path');

/* The whole check, connection and answer, gets this long. A skill that waits for a slow network is worse than none. */
var TIMEOUT_MS = 2000;
/* A manifest is a few hundred bytes. Anything far larger is not one, and is not read to the end. */
var MAX_BYTES = 65536;
var VERSION_RE = /^\d+\.\d+\.\d+$/;
/* The plugin's file, for a plugin added by upload. The advice names it by this name and the plugin's own download link. */
var PLUGIN_FILE_NAME = 'sql-studio.plugin';

/**
 * @function readInfo
 * @description Reads what the build wrote to scripts/lib/skill-info.json: the skill's name and version, the
 *   download link, the address of the manifest, and the channel the copy shipped in.
 * @returns {{name: string, version: string, downloadUrl: string, versionUrl: string, channel?: string}}
 */
function readInfo() {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'lib', 'skill-info.json'), 'utf8'));
};

/**
 * @function compareVersions
 * @description Compares two major.minor.patch versions.
 * @param {string} a
 * @param {string} b
 * @returns {number} 1 when a is newer, -1 when b is, 0 when they are equal.
 */
function compareVersions(a, b) {
    var partsA = String(a).split('.');
    var partsB = String(b).split('.');
    for (var i = 0; i < 3; i++) {
        var diff = (Number(partsA[i]) || 0) - (Number(partsB[i]) || 0);
        if (diff !== 0) return diff > 0 ? 1 : -1;
    };
    return 0;
};

/**
 * @function skillVersionOf
 * @description Picks the skill's version out of a manifest: skill.version when it is a version, else the top-level
 *   version, which is SQL Studio's and is the skill's too, as the two ship together.
 * @param {*} manifest - The parsed JSON.
 * @returns {?string} A version, or null when the manifest holds none.
 */
function skillVersionOf(manifest) {
    if (!manifest || typeof manifest !== 'object') return null;
    if (manifest.skill && typeof manifest.skill === 'object' && VERSION_RE.test(String(manifest.skill.version))) {
        return String(manifest.skill.version);
    };
    return VERSION_RE.test(String(manifest.version)) ? String(manifest.version) : null;
};

/**
 * @function ownerPrefix
 * @description The start of a link up to its owner: https://github.com/MateuszDabrowski/ for a link into the
 *   author's repository.
 * @param {string} url
 * @returns {string}
 */
function ownerPrefix(url) {
    var match = /^(https:\/\/[^/]+\/[^/]+\/)/.exec(String(url));
    return match ? match[1] : '';
};

/**
 * @function downloadUrlOf
 * @description The link to print. It is the manifest's skill.download when that is a link into the same owner's
 *   repositories as the built-in one, so the author can move the file. Anything else in the manifest is not
 *   trusted to send the user somewhere, and the built-in link is used.
 * @param {*} manifest - The parsed JSON.
 * @param {string} builtIn - The link in skill-info.json.
 * @returns {string}
 */
function downloadUrlOf(manifest, builtIn) {
    var offered = manifest && manifest.skill && typeof manifest.skill === 'object' ? String(manifest.skill.download || '') : '';
    if (offered && ownerPrefix(offered) && ownerPrefix(offered) === ownerPrefix(builtIn)) return offered;
    return builtIn;
};

/**
 * @function isInsidePlugin
 * @description Whether a skill's scripts folder belongs to a plugin: the skill's folder sits under a folder named
 *   skills, in a folder that holds .claude-plugin/plugin.json.
 * @param {string} scriptsDir - The absolute folder of this script, <skill>/scripts.
 * @returns {boolean}
 */
function isInsidePlugin(scriptsDir) {
    try {
        var skillDir = path.resolve(scriptsDir, '..');
        var skillsDir = path.dirname(skillDir);
        if (path.basename(skillsDir) !== 'skills') return false;
        return fs.existsSync(path.join(path.dirname(skillsDir), '.claude-plugin', 'plugin.json'));
    } catch (e) {
        return false;
    };
};

/**
 * @function isPluginCopy
 * @description Whether this copy of the skill is the plugin's. The channel in skill-info.json decides: "plugin" is the
 *   plugin's copy and "skill" the .skill file's. Without a channel, as an older build wrote skill-info.json, the folders
 *   decide (isInsidePlugin).
 * @param {{channel?: string}} info - The built-in facts.
 * @param {string} scriptsDir - The absolute folder of this script, <skill>/scripts.
 * @returns {boolean}
 */
function isPluginCopy(info, scriptsDir) {
    var channel = info && typeof info === 'object' ? info.channel : undefined;
    if (channel === 'plugin') return true;
    if (channel === 'skill') return false;
    return isInsidePlugin(scriptsDir);
};

/**
 * @function pluginVersionOf
 * @description Picks the plugin's version out of a manifest: plugin.version when it is a version, else what
 *   skillVersionOf finds, as the plugin and the skill ship together at SQL Studio's version.
 * @param {*} manifest - The parsed JSON.
 * @returns {?string} A version, or null when the manifest holds none.
 */
function pluginVersionOf(manifest) {
    if (manifest && typeof manifest === 'object' && manifest.plugin && typeof manifest.plugin === 'object' && VERSION_RE.test(String(manifest.plugin.version))) {
        return String(manifest.plugin.version);
    };
    return skillVersionOf(manifest);
};

/**
 * @function pluginDownloadUrlOf
 * @description The link to the .plugin file to print: the manifest's plugin.download when it is a link into the same
 *   owner's repositories as the built-in one, else the built-in link.
 * @param {*} manifest - The parsed JSON.
 * @param {{downloadUrl: string, pluginDownloadUrl?: string}} info - The built-in facts.
 * @returns {string}
 */
function pluginDownloadUrlOf(manifest, info) {
    var builtIn = info.pluginDownloadUrl || info.downloadUrl;
    var offered = manifest && manifest.plugin && typeof manifest.plugin === 'object' ? String(manifest.plugin.download || '') : '';
    if (offered && ownerPrefix(offered) && ownerPrefix(offered) === ownerPrefix(builtIn)) return offered;
    return builtIn;
};

/**
 * @function updateLine
 * @description The one line to print, or an empty string when the manifest offers nothing newer. It is information,
 *   not a warning. Inside the plugin it says how to update the plugin, and elsewhere how to download the skill.
 * @param {{name: string, version: string, downloadUrl: string, pluginDownloadUrl?: string, pluginName?: string, marketplace?: string, marketplaceName?: string}} info - The built-in facts.
 * @param {*} manifest - The parsed JSON.
 * @param {boolean} [isPlugin] - Whether this copy is the plugin's (isPluginCopy).
 * @returns {string}
 */
function updateLine(info, manifest, isPlugin) {
    if (isPlugin) {
        var latestPlugin = pluginVersionOf(manifest);
        if (!latestPlugin || compareVersions(latestPlugin, info.version) <= 0) return '';
        var pluginId = (info.pluginName || 'sql-studio') + '@' + (info.marketplaceName || 'mateuszdabrowski');
        return 'A newer SQL Studio plugin is available (you have ' + info.version + ', latest ' + latestPlugin + '). ' +
            'In the Claude app or on claude.ai, open the marketplace ' + (info.marketplace || 'MateuszDabrowski/claude') + ' in Customize > Plugins and select Check for updates, ' +
            'or turn on Sync automatically there to get each new version. ' +
            'In Claude Code, run claude plugin update ' + pluginId + ' in a terminal, and then /reload-plugins in the session. ' +
            'To get each new version there, turn on auto-update for the marketplace under Marketplaces in /plugin. ' +
            'If you added the plugin as a file, download the new ' + PLUGIN_FILE_NAME + ' from ' + pluginDownloadUrlOf(manifest, info) + ' and upload it again.';
    };
    var latest = skillVersionOf(manifest);
    if (!latest || compareVersions(latest, info.version) <= 0) return '';
    return 'A newer ' + info.name + ' skill is available (you have ' + info.version + ', latest ' + latest + '). ' +
        'Download it from ' + downloadUrlOf(manifest, info.downloadUrl) + '. ' +
        'In the Claude app or on claude.ai, open Customize > Skills, remove the old ' + info.name + ', and upload the new ' + info.name + '.skill file. ' +
        'In Claude Code, unzip it into ~/.claude/skills/ (unzip ' + info.name + '.skill -d ~/.claude/skills/), replacing the old ' + info.name + ' folder.';
};

/**
 * @function fetchManifest
 * @description Reads the manifest with a limit on time and size. It does not follow a redirect, and it ends with
 *   null on any trouble, so the caller has one case to handle.
 * @param {string} url - An https link, or an http link for a test server.
 * @param {function(?Object): void} done - Called once, with the parsed manifest or null.
 */
function fetchManifest(url, done) {
    var isDone = false;
    var request = null;
    var timer = null;

    /**
     * @function finish
     * @description Ends the check once, whatever ended it first.
     * @param {?Object} value - The manifest, or null.
     */
    function finish(value) {
        if (isDone) return;
        isDone = true;
        clearTimeout(timer);
        if (request) request.destroy();
        done(value);
    };

    timer = setTimeout(function () { finish(null); }, TIMEOUT_MS);
    try {
        var client = /^http:/i.test(url) ? http : https;
        request = client.get(url, { headers: { 'User-Agent': 'sf-mce-sql-skill', 'Accept': 'application/json' } }, function (res) {
            if (res.statusCode !== 200) {
                finish(null);
                return;
            };
            var chunks = [];
            var size = 0;
            res.on('data', function (chunk) {
                size += chunk.length;
                if (size > MAX_BYTES) {
                    finish(null);
                    return;
                };
                chunks.push(chunk);
            });
            res.on('end', function () {
                try {
                    finish(JSON.parse(Buffer.concat(chunks).toString('utf8')));
                } catch (e) {
                    finish(null);
                };
            });
            res.on('error', function () { finish(null); });
        });
        request.on('error', function () { finish(null); });
    } catch (e) {
        finish(null);
    };
};

/**
 * @function main
 * @description Reads the built-in facts, asks for the manifest, and prints the update line if there is one. Every
 *   failure ends in silence.
 */
function main() {
    var info;
    try {
        info = readInfo();
    } catch (e) {
        return;
    };
    var url = process.env.SF_MCE_SQL_VERSION_URL || info.versionUrl;
    fetchManifest(url, function (manifest) {
        try {
            var line = updateLine(info, manifest, isPluginCopy(info, __dirname));
            if (line) console.log(line);
        } catch (e) {
            /* Nothing to say: the check is a courtesy. */
        };
    });
};

if (require.main === module) {
    process.exitCode = 0;
    main();
};

module.exports = {
    compareVersions: compareVersions,
    skillVersionOf: skillVersionOf,
    pluginVersionOf: pluginVersionOf,
    isInsidePlugin: isInsidePlugin,
    isPluginCopy: isPluginCopy,
    pluginDownloadUrlOf: pluginDownloadUrlOf,
    downloadUrlOf: downloadUrlOf,
    updateLine: updateLine,
    fetchManifest: fetchManifest,
    TIMEOUT_MS: TIMEOUT_MS
};
