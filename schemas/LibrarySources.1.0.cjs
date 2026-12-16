'use strict';

const LIBRARY_SOURCES_KEY = 'LIBRARY_SOURCES';

/**
 * Validate a raw `LIBRARY_SOURCES` JSON string or parsed object.
 * Returns `{ ok: true, value: { version: 1, sources } }` or `{ ok: false, error }`.
 */
function validateLibrarySourcesDefinition(raw) {
    let parsed = raw;
    if (typeof raw === 'string') {
        try {
            parsed = JSON.parse(raw);
        } catch (err) {
            return { ok: false, error: `Invalid JSON in LIBRARY_SOURCES: ${err.message}` };
        }
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false, error: 'LIBRARY_SOURCES must be a JSON object' };
    }
    if (parsed.version !== 1) {
        return { ok: false, error: `Unsupported LIBRARY_SOURCES version: ${String(parsed.version)}` };
    }
    if (!Array.isArray(parsed.sources)) {
        return { ok: false, error: 'LIBRARY_SOURCES.sources must be an array' };
    }

    const seenKeys = new Set();
    const sources = [];
    for (let i = 0; i < parsed.sources.length; i++) {
        const entry = parsed.sources[i];
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            return { ok: false, error: `LIBRARY_SOURCES.sources[${i}] must be an object` };
        }
        const collectionKey = typeof entry.collectionKey === 'string' ? entry.collectionKey.trim() : '';
        const name = typeof entry.name === 'string' ? entry.name.trim() : '';
        if (!collectionKey) {
            return { ok: false, error: `LIBRARY_SOURCES.sources[${i}].collectionKey must be a non-empty string` };
        }
        if (!name) {
            return { ok: false, error: `LIBRARY_SOURCES.sources[${i}].name must be a non-empty string` };
        }
        if (seenKeys.has(collectionKey)) {
            return { ok: false, error: `Duplicate collectionKey "${collectionKey}" in LIBRARY_SOURCES` };
        }
        seenKeys.add(collectionKey);
        sources.push({ collectionKey, name });
    }

    return { ok: true, value: { version: 1, sources } };
}

exports.LIBRARY_SOURCES_KEY = LIBRARY_SOURCES_KEY;
exports.validateLibrarySourcesDefinition = validateLibrarySourcesDefinition;
