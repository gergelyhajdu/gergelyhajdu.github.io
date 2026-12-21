/* Fejlesztette: Hajdu Gergely, gergelyhajdu.hu */
(() => {
  'use strict';

  const STAT_KEYS = ['health', 'attack', 'defense'];
  const DEFEAT_SCENE_ID = 9999999;
  const CONTINUATION_SCENE_ID = 9999990;
  const CHAPTER_COUNT = 100;
  const MAX_HEALTH = Number.MAX_SAFE_INTEGER;
  const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.ogg', '.ogv', '.mov', '.m4v'];
  const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.aac', '.flac'];

  const MESSAGES = {
    hu: {
      sceneBadge: (id) => `Jelenet #${id}`,
      restart: 'Újrakezdés',
      endingNotice: 'A kaland véget ért. Újrakezdéssel felfedezhetsz egy másik utat.',
      defeatNotice: 'A hős életereje 0-ra csökkent, ezért a kaland véget ért. Kezdd újra, és próbálj másik utat!',
      translationFallbackNotice: '',
      chapter: (number) => `${number}. fejezet`,
      noAvailableChapters: 'Még nincs elérhető fejezet.',
      narrationAudioAria: 'Jelenet hangalámondása',
      deltaTooltips: {
        choice: (formatted) => `Előző választás hatása: ${formatted}`,
        combat: (formatted) => `Harc hatása: ${formatted}`,
        reward: (formatted) => `Fejezetzáró érték: ${formatted}`
      },
      enemyLabel: 'Ellenség',
      enemyStatLabels: {
        health: 'Életerő',
        attack: 'Támadás',
        defense: 'Védelem'
      },
      combat: {
        enemyHit: (enemyAtk, heroDef, dmg) =>
          `Az ellenfél megütött (támadása ${enemyAtk} > védelmed ${heroDef}): -${dmg} életerő.`,
        enemyBlocked: (enemyAtk, heroDef) =>
          `Kivédted az ellenfél csapását (védelmed ${heroDef} ≥ támadása ${enemyAtk}): nem veszítettél életerőt.`,
        heroCounterWeak: (heroAtk, enemyDef) =>
          `A támadásod nem haladta meg az ellenfél védelmét (${heroAtk} ≤ ${enemyDef}): -1 életerő.`,
        heroCounterStrong: (heroAtk, enemyDef) =>
          `A támadásod áttörte az ellenfél védelmét (${heroAtk} > ${enemyDef}): nem veszítettél életerőt.`,
        defeatedSummary: 'Az összecsapásban az életerőd 0-ra csökkent.'
      },
      errors: {
        loadFailed: 'A történet adatfájlja nem tölthető be. Ellenőrizd a fájl elérhetőségét, és próbáld újra később.',
        fileProtocolBlocked:
          'A történet JSON adatfájlja közvetlen fájlmegnyitáskor (file://) a böngésző biztonsági korlátozása miatt nem tölthető be. Nyisd meg az oldalt helyi statikus HTTP-kiszolgálón vagy GitHub Pages-en.',
        invalidData: 'A történet adatfájlja hibás vagy hiányos szerkezetű.',
        missingStartScene: (id) => `A kezdőjelenet (ID: ${id}) nem található a történet adatfájljában.`,
        missingNextScene: (id) => `Hibás választás: a(z) ${id} azonosítójú jelenet nem található a történetben.`,
        mediaLoadFailed: 'A jelenethez tartozó médiafájl nem tölthető be.'
      }
    },
    en: {
      sceneBadge: (id) => `Scene #${id}`,
      restart: 'Restart',
      endingNotice: 'The adventure has ended. Restart to explore a different path.',
      defeatNotice: 'Your hero’s health has dropped to 0, ending the adventure. Restart to try a different path.',
      translationFallbackNotice:
        'Note: Parts of this scene are currently shown in Hungarian while the English translation is in progress.',
      chapter: (number) => `Chapter ${number}`,
      noAvailableChapters: 'No chapter is available yet.',
      narrationAudioAria: 'Scene narration audio',
      deltaTooltips: {
        choice: (formatted) => `Previous choice effect: ${formatted}`,
        combat: (formatted) => `Combat effect: ${formatted}`,
        reward: (formatted) => `Chapter reward: ${formatted}`
      },
      enemyLabel: 'Enemy',
      enemyStatLabels: {
        health: 'Health',
        attack: 'Attack',
        defense: 'Defense'
      },
      combat: {
        enemyHit: (enemyAtk, heroDef, dmg) =>
          `The enemy struck you (attack ${enemyAtk} > your defense ${heroDef}): -${dmg} health.`,
        enemyBlocked: (enemyAtk, heroDef) =>
          `You blocked the enemy’s strike (your defense ${heroDef} ≥ attack ${enemyAtk}): 0 damage.`,
        heroCounterWeak: (heroAtk, enemyDef) =>
          `Your attack did not exceed the enemy’s defense (${heroAtk} ≤ ${enemyDef}): -1 health.`,
        heroCounterStrong: (heroAtk, enemyDef) =>
          `Your attack broke through the enemy’s defense (${heroAtk} > ${enemyDef}): no health lost.`,
        defeatedSummary: 'Your health dropped to 0 during the encounter.'
      },
      errors: {
        loadFailed: 'The story data file could not be loaded. Please check the file path and try again later.',
        fileProtocolBlocked:
          'The story JSON file cannot be loaded when opened directly via file:// due to browser security restrictions. Open the page through a local static HTTP server or GitHub Pages.',
        invalidData: 'The story data file has an invalid or incomplete structure.',
        missingStartScene: (id) => `The starting scene (ID: ${id}) could not be found in the story data file.`,
        missingNextScene: (id) => `Invalid choice: scene ID ${id} could not be found in the story.`,
        mediaLoadFailed: 'The media file for this scene could not be loaded.'
      }
    }
  };

  function getLanguage(root) {
    const raw = (root.getAttribute('data-lang') || document.documentElement.lang || 'hu').trim().toLowerCase();
    return raw.startsWith('hu') ? 'hu' : 'en';
  }

  function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function isStat(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }

  function chapterNumber(id) {
    return Number.isSafeInteger(id) && id >= 1 && id <= CHAPTER_COUNT * 100
      ? Math.floor((id - 1) / 100) + 1 : null;
  }

  function isSpecialScene(id) {
    return Number.isSafeInteger(id) && id > 9000000;
  }

  function isChapterEnd(id) {
    return chapterNumber(id) !== null && id % 100 === 0;
  }

  function chapterEndTarget(id, story) {
    return story.chapters.get(chapterNumber(id) + 1) === true ? id + 1 : CONTINUATION_SCENE_ID;
  }

  function isPlayableScene(id, story) {
    return !story.chapters || isSpecialScene(id) || story.chapters.get(chapterNumber(id)) === true;
  }

  function validChapterIndex(story, knownIds) {
    if (!story.chapters) return true;
    if (!knownIds || story.startSceneId !== 1 || !story.chapters.has(1) ||
        !knownIds.has(CONTINUATION_SCENE_ID) ||
        (Array.from(story.chapters.values()).some(Boolean) && !story.chapters.get(1))) return false;
    for (const [number, available] of story.chapters) {
      if (!knownIds.has((number - 1) * 100 + 1) || !knownIds.has(number * 100) ||
          (available && number > 1 && !knownIds.has((number - 1) * 100))) return false;
    }
    return Array.from(knownIds).every(id => isSpecialScene(id) || story.chapters.has(chapterNumber(id)));
  }

  function validEndStats(stats) {
    return stats && !Array.isArray(stats) && STAT_KEYS.every(key => isStat(stats[key])) && stats.health > 0;
  }

  function validChapterScene(scene, story, knownIds) {
    if (!story.chapters) return true;
    const number = chapterNumber(scene.id);
    const choices = scene.choices || [];
    if (isSpecialScene(scene.id)) return !choices.length && scene.chapterEndStats === undefined;
    if (!story.chapters.has(number)) return false;
    const available = story.chapters.get(number);
    if (isChapterEnd(scene.id)) {
      const needsReward = available || story.chapters.get(number + 1) === true;
      if ((needsReward || scene.chapterEndStats !== undefined) && !validEndStats(scene.chapterEndStats)) return false;
      return choices.length === 1 && choices[0].nextId === chapterEndTarget(scene.id, story) &&
        choices[0].requireFlag == null && choices[0].flagChange == null &&
        !Object.values(choices[0].effects || {}).some(Boolean) && scene.exclusiveChoice == null;
    }
    if (scene.chapterEndStats !== undefined || (available && !choices.length)) return false;
    return choices.every(choice =>
      (isSpecialScene(choice.nextId) || chapterNumber(choice.nextId) === number) &&
      (!available || knownIds.has(choice.nextId)));
  }

  function isValidLocalizedText(value) {
    if (typeof value === 'string') {
      return true;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return false;
    }
    const hasHu = typeof value.hu === 'string';
    const hasEn = typeof value.en === 'string';
    const validHu = value.hu === undefined || value.hu === null || hasHu;
    const validEn = value.en === undefined || value.en === null || hasEn;
    return (hasHu || hasEn) && validHu && validEn;
  }

  function resolveLocalizedText(value, lang) {
    if (typeof value === 'string') {
      return { text: value, usedHungarianFallback: false };
    }
    if (!value || typeof value !== 'object') {
      return { text: '', usedHungarianFallback: false };
    }

    const huText = typeof value.hu === 'string' ? value.hu : '';
    const enText = typeof value.en === 'string' ? value.en : '';

    if (lang === 'en') {
      if (enText.trim().length > 0) {
        return { text: enText, usedHungarianFallback: false };
      }
      if (huText.trim().length > 0) {
        return { text: huText, usedHungarianFallback: true };
      }
      return { text: '', usedHungarianFallback: false };
    }

    if (huText.trim().length > 0) {
      return { text: huText, usedHungarianFallback: false };
    }
    return { text: enText, usedHungarianFallback: false };
  }

  function isSafeRelativePath(src) {
    if (typeof src !== 'string') {
      return false;
    }
    const trimmed = src.trim();
    if (!trimmed) {
      return false;
    }
    // Reject backslashes, control characters, protocol-relative URLs, and URI schemes (http:, https:, javascript:, data:, etc.)
    if (
      trimmed.includes('\\') ||
      /[\u0000-\u001f\u007f]/.test(trimmed) ||
      trimmed.startsWith('//') ||
      /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ) {
      return false;
    }
    return true;
  }

  function isSafeHttpsUrl(src) {
    if (typeof src !== 'string') {
      return false;
    }
    const trimmed = src.trim();
    if (!trimmed) {
      return false;
    }
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' && Boolean(parsed.hostname);
    } catch (_err) {
      return false;
    }
  }

  function isSafeImageSrc(src) {
    return isSafeRelativePath(src) || isSafeHttpsUrl(src);
  }

  function isSafeAudioSrc(src) {
    return isSafeRelativePath(src) || isSafeHttpsUrl(src);
  }

  function parseYouTubeVideoId(src) {
    if (typeof src !== 'string') {
      return null;
    }
    const trimmed = src.trim();
    if (!trimmed) {
      return null;
    }
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch (_err) {
      return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    let candidate = '';

    if (host === 'youtu.be') {
      candidate = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v') || '';
      } else if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')) {
        candidate = parts[1];
      }
    } else {
      return null;
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
  }

  function detectMediaType(media) {
    if (media.type === 'image' || media.type === 'audio') {
      return media.type;
    }
    if (media.type === 'video' || media.type === 'youtube') {
      return 'video';
    }
    if (parseYouTubeVideoId(media.src)) {
      return 'video';
    }
    const cleanPath = String(media.src || '').split(/[?#]/)[0].toLowerCase();
    if (AUDIO_EXTENSIONS.some((ext) => cleanPath.endsWith(ext))) {
      return 'audio';
    }
    if (VIDEO_EXTENSIONS.some((ext) => cleanPath.endsWith(ext))) {
      return 'video';
    }
    return 'image';
  }

  function isSafeChunkFile(file) {
    if (!isSafeRelativePath(file)) {
      return false;
    }
    const trimmed = file.trim();
    if (trimmed.startsWith('/') || /[%?#]/.test(trimmed)) {
      return false;
    }
    const segments = trimmed.split('/');
    if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) {
      return false;
    }
    return trimmed.toLowerCase().endsWith('.json');
  }

  function normalizeFlagId(value) {
    if (typeof value === 'number') {
      return Number.isSafeInteger(value) && value >= 1 ? String(value) : null;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (/^[1-9]\d*$/.test(trimmed) && Number.isSafeInteger(Number(trimmed))) {
        return trimmed;
      }
    }
    return null;
  }

  function isValidFlagChange(change) {
    if (change === undefined || change === null) {
      return true;
    }
    if (typeof change !== 'object' || Array.isArray(change)) {
      return false;
    }
    if (typeof change.id !== 'number' || normalizeFlagId(change.id) === null) {
      return false;
    }
    return change.value === 0 || change.value === 1;
  }

  function sanitizeFlags(raw, definedIds = null) {
    const clean = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return clean;
    }
    for (const [key, val] of Object.entries(raw)) {
      const normKey = normalizeFlagId(key);
      if (normKey !== null && (!definedIds || definedIds.has(normKey)) && val === 1) {
        clean[normKey] = 1;
      }
    }
    return clean;
  }

  function cloneFlags(flags) {
    return sanitizeFlags(flags);
  }

  function isChoiceConditionMet(choice, activeFlags) {
    if (!choice || typeof choice !== 'object') {
      return false;
    }
    if (choice.requireFlag === undefined || choice.requireFlag === null || choice.requireFlag === '') {
      return true;
    }
    const reqKey = normalizeFlagId(choice.requireFlag);
    if (reqKey === null) {
      return false;
    }
    return Boolean(
      activeFlags && Object.prototype.hasOwnProperty.call(activeFlags, reqKey) && activeFlags[reqKey] === 1
    );
  }

  function getVisibleChoices(scene, activeFlags, lang) {
    const rawChoices = Array.isArray(scene?.choices) ? scene.choices : [];
    const visibleChoices = rawChoices.filter((choice) =>
      isChoiceConditionMet(choice, activeFlags) &&
      resolveLocalizedText(choice.text, lang).text.trim().length > 0
    );
    const exclusive = scene?.exclusiveChoice;
    if (exclusive && typeof exclusive === 'object' && !Array.isArray(exclusive)) {
      const { slot, index } = exclusive;
      if ((slot === 3 || slot === 4) && Number.isSafeInteger(index) &&
          index >= 1 && index <= Math.min(slot, rawChoices.length) &&
          rawChoices.length - index <= 4 - slot) {
        const choice = rawChoices[index - 1];
        if (visibleChoices.includes(choice) && Number.isSafeInteger(choice.requireFlag) &&
            choice.requireFlag > 0) {
          return [choice];
        }
      }
    }
    return visibleChoices;
  }

  function applyChoiceFlagChange(activeFlags, choice) {
    const nextFlags = cloneFlags(activeFlags);
    if (!choice || !choice.flagChange || typeof choice.flagChange !== 'object' || Array.isArray(choice.flagChange)) {
      return nextFlags;
    }
    const key = normalizeFlagId(choice.flagChange.id);
    if (key === null) {
      return nextFlags;
    }
    if (choice.flagChange.value === 1) {
      nextFlags[key] = 1;
    } else if (choice.flagChange.value === 0) {
      delete nextFlags[key];
    }
    return nextFlags;
  }

  function isValidScene(scene, definedIds) {
    if (
      !scene ||
      typeof scene !== 'object' ||
      (!Number.isSafeInteger(scene.id) || scene.id < 1) ||
      !isValidLocalizedText(scene.title) ||
      !isValidLocalizedText(scene.text)
    ) {
      return false;
    }
    if (scene.enemy !== undefined && scene.enemy !== null) {
      if (
        typeof scene.enemy !== 'object' ||
        Array.isArray(scene.enemy) ||
        !isValidLocalizedText(scene.enemy.name) ||
        !STAT_KEYS.every((key) => isStat(scene.enemy[key]))
      ) {
        return false;
      }
    }
    if (scene.choices !== undefined) {
      if (!Array.isArray(scene.choices) || scene.choices.length > 4) {
        return false;
      }
      for (const choice of scene.choices) {
        if (!choice || typeof choice !== 'object' || !isValidLocalizedText(choice.text) ||
            !Number.isSafeInteger(choice.nextId) || choice.nextId < 1) {
          return false;
        }
        if (choice.requireFlag !== undefined && choice.requireFlag !== null && (typeof choice.requireFlag !== 'number' || normalizeFlagId(choice.requireFlag) === null)) {
          return false;
        }
        if (choice.effects != null && (typeof choice.effects !== 'object' || Array.isArray(choice.effects) ||
            STAT_KEYS.some((key) => Object.prototype.hasOwnProperty.call(choice.effects, key) && !Number.isSafeInteger(choice.effects[key])))) {
          return false;
        }
        if ((choice.requireFlag != null && !definedIds.has(normalizeFlagId(choice.requireFlag))) ||
            !isValidFlagChange(choice.flagChange) ||
            (choice.flagChange != null && !definedIds.has(normalizeFlagId(choice.flagChange.id)))) {
          return false;
        }
      }
      if (scene.choices.length && !scene.choices.some((choice) =>
        choice.requireFlag == null && resolveLocalizedText(choice.text, 'hu').text.trim())) {
        return false;
      }
    }
    return true;
  }

  function validateStoryData(data, ui) {
    if (!data || typeof data !== 'object') {
      return { error: ui.errors.invalidData };
    }

    if ((!Number.isSafeInteger(data.startSceneId) || data.startSceneId < 1)) {
      return { error: ui.errors.invalidData };
    }

    if (!data.initialStats || typeof data.initialStats !== 'object') {
      return { error: ui.errors.invalidData };
    }

    for (const key of STAT_KEYS) {
      if (!isStat(data.initialStats[key])) {
        return { error: ui.errors.invalidData };
      }
    }

    const seenFlagIds = new Set();
    if (data.flags !== undefined) {
      if (!Array.isArray(data.flags)) {
        return { error: ui.errors.invalidData };
      }
      for (const item of data.flags) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          return { error: ui.errors.invalidData };
        }
        const normFlagId = typeof item.id === 'number' ? normalizeFlagId(item.id) : null;
        if (normFlagId === null || seenFlagIds.has(normFlagId)) {
          return { error: ui.errors.invalidData };
        }
        if (typeof item.description !== 'string' || !item.description.trim()) {
          return { error: ui.errors.invalidData };
        }
        seenFlagIds.add(normFlagId);
      }
    }

    const story = {
      flagIds: seenFlagIds,
      startSceneId: data.startSceneId,
      enableSceneJump: data.enableSceneJump === true,
      initialStats: {
        health: Math.max(0, data.initialStats.health),
        attack: Math.max(0, data.initialStats.attack),
        defense: Math.max(0, data.initialStats.defense)
      }
    };
    if (data.chapters !== undefined) {
      if (!Array.isArray(data.chapters) || !data.chapters.length) return { error: ui.errors.invalidData };
      story.chapters = new Map();
      for (const entry of data.chapters) {
        if (!entry || !Number.isSafeInteger(entry.id) || entry.id < 1 || entry.id > CHAPTER_COUNT ||
            typeof entry.available !== 'boolean' || story.chapters.has(entry.id)) {
          return { error: ui.errors.invalidData };
        }
        story.chapters.set(entry.id, entry.available);
      }
    }

    // Format v2: chunked database manifest (lazy-loaded per 100-scene file)
    if (Array.isArray(data.chunks)) {
      if (data.chunks.length === 0) {
        return { error: ui.errors.invalidData };
      }

      const chunks = [];
      const seenFiles = new Set();
      let allHaveSceneIds = true;
      const knownSceneIds = new Set();

      for (const entry of data.chunks) {
        if (
          !entry ||
          typeof entry !== 'object' ||
          !isSafeChunkFile(entry.file) ||
          !Number.isSafeInteger(entry.fromId) || entry.fromId < 1 ||
          !Number.isSafeInteger(entry.toId) ||
          entry.fromId > entry.toId
        ) {
          return { error: ui.errors.invalidData };
        }

        const file = entry.file.trim();
        if (seenFiles.has(file)) {
          return { error: ui.errors.invalidData };
        }
        seenFiles.add(file);

        let sceneIdsSet = null;
        if (entry.sceneIds !== undefined) {
          if (!Array.isArray(entry.sceneIds)) {
            return { error: ui.errors.invalidData };
          }
          sceneIdsSet = new Set();
          for (const sid of entry.sceneIds) {
            if (!Number.isSafeInteger(sid) || sid < entry.fromId || sid > entry.toId || knownSceneIds.has(sid)) {
              return { error: ui.errors.invalidData };
            }
            sceneIdsSet.add(sid);
            knownSceneIds.add(sid);
          }
        } else {
          allHaveSceneIds = false;
        }

        chunks.push({
          file,
          fromId: entry.fromId,
          toId: entry.toId,
          sceneIdsSet
        });
      }

      chunks.sort((a, b) => a.fromId - b.fromId);
      if (chunks.some((chunk, i) => i > 0 && chunk.fromId <= chunks[i - 1].toId)) {
        return { error: ui.errors.invalidData };
      }
      const resolvedKnownIds = allHaveSceneIds ? knownSceneIds : null;
      if (!validChapterIndex(story, resolvedKnownIds)) return { error: ui.errors.invalidData };
      const hasStartChunk = resolvedKnownIds
        ? resolvedKnownIds.has(story.startSceneId)
        : chunks.some((c) => c.sceneIdsSet ? c.sceneIdsSet.has(story.startSceneId)
          : story.startSceneId >= c.fromId && story.startSceneId <= c.toId);
      if (!hasStartChunk) {
        return { error: ui.errors.missingStartScene(story.startSceneId) };
      }

      let sceneIndex = null;
      if (Array.isArray(data.sceneIndex)) {
        sceneIndex = [];
        for (const item of data.sceneIndex) {
          if (item && typeof item === 'object' && isFiniteNumber(item.id) && isValidLocalizedText(item.title)) {
            sceneIndex.push({ id: item.id, title: item.title });
          }
        }
      }

      return {
        story,
        sceneMap: new Map(),
        chunks,
        knownSceneIds: resolvedKnownIds,
        sceneIndex
      };
    }

    // Legacy monolithic story.json (scenes inline)
    if (!Array.isArray(data.scenes) || data.scenes.length === 0) {
      return { error: ui.errors.invalidData };
    }

    const sceneMap = new Map();
    for (const scene of data.scenes) {
      if (!isValidScene(scene, story.flagIds) || sceneMap.has(scene.id)) {
        return { error: ui.errors.invalidData };
      }
      sceneMap.set(scene.id, scene);
    }

    if (!sceneMap.has(story.startSceneId)) {
      return { error: ui.errors.missingStartScene(story.startSceneId) };
    }
    const inlineIds = new Set(sceneMap.keys());
    if (!validChapterIndex(story, inlineIds) ||
        Array.from(sceneMap.values()).some(scene => !validChapterScene(scene, story, inlineIds))) {
      return { error: ui.errors.invalidData };
    }

    return {
      story,
      sceneMap,
      chunks: [],
      knownSceneIds: new Set(sceneMap.keys()),
      sceneIndex: null
    };
  }

  function validateChunkData(data, definedIds) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.scenes)) {
      return null;
    }
    const scenes = [];
    const seenIds = new Set();
    for (const scene of data.scenes) {
      if (!isValidScene(scene, definedIds) || seenIds.has(scene.id)) {
        return null;
      }
      seenIds.add(scene.id);
      scenes.push(scene);
    }
    return scenes;
  }

  function getSceneEnemy(scene) {
    if (!scene || !scene.enemy || typeof scene.enemy !== 'object') {
      return null;
    }
    return {
      name: scene.enemy.name,
      health: Math.max(0, scene.enemy.health),
      attack: Math.max(0, scene.enemy.attack),
      defense: Math.max(0, scene.enemy.defense)
    };
  }

  function resolveEnemyCombat(heroStats, enemy) {
    const nextStats = {
      health: heroStats.health,
      attack: heroStats.attack,
      defense: heroStats.defense
    };
    let enemyHitDamage = 0;
    let counterDamage = 0;
    let defeated = false;
    let defeatedAtStep = 0;

    // Step 1: Enemy strikes first upon arrival
    if (nextStats.defense < enemy.attack) {
      enemyHitDamage = enemy.attack - nextStats.defense;
      nextStats.health = Math.max(0, nextStats.health - enemyHitDamage);
      if (nextStats.health <= 0) {
        defeated = true;
        defeatedAtStep = 1;
      }
    }

    // Step 2: Hero counter-attacks (only if hero survived Step 1)
    if (!defeated) {
      if (nextStats.attack <= enemy.defense) {
        counterDamage = 1;
        nextStats.health = Math.max(0, nextStats.health - 1);
        if (nextStats.health <= 0) {
          defeated = true;
          defeatedAtStep = 2;
        }
      }
    }

    return {
      stats: nextStats,
      combat: {
        enemyName: enemy.name,
        enemyStats: {
          health: enemy.health,
          attack: enemy.attack,
          defense: enemy.defense
        },
        heroDefense: nextStats.defense,
        heroAttack: nextStats.attack,
        enemyHitDamage,
        counterDamage,
        defeated,
        defeatedAtStep
      }
    };
  }

  function sanitizeSavedCombat(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return null;
    }
    if (
      !Number.isSafeInteger(raw.sourceSceneId) || raw.sourceSceneId < 1 ||
      !raw.enemyStats ||
      typeof raw.enemyStats !== 'object' ||
      !STAT_KEYS.every((key) => isStat(raw.enemyStats[key])) ||
      !isStat(raw.heroDefense) || !isStat(raw.heroAttack) ||
      !isStat(raw.enemyHitDamage) || !isStat(raw.counterDamage) ||
      typeof raw.defeated !== 'boolean' || ![0, 1, 2].includes(raw.defeatedAtStep)
    ) {
      return null;
    }
    return {
      sourceSceneId: raw.sourceSceneId,
      enemyName: isValidLocalizedText(raw.enemyName) ? raw.enemyName : { hu: '', en: '' },
      enemyStats: {
        health: Math.max(0, raw.enemyStats.health),
        attack: Math.max(0, raw.enemyStats.attack),
        defense: Math.max(0, raw.enemyStats.defense)
      },
      heroDefense: Math.max(0, raw.heroDefense),
      heroAttack: Math.max(0, raw.heroAttack),
      enemyHitDamage: Math.max(0, raw.enemyHitDamage),
      counterDamage: Math.max(0, raw.counterDamage),
      defeated: raw.defeated === true,
      defeatedAtStep: isFiniteNumber(raw.defeatedAtStep) ? raw.defeatedAtStep : 0
    };
  }

  function matchesSavedCombat(saved, scene, knownIds, story) {
    const { combat, stats } = saved;
    const dead = stats.health === 0;
    if (dead && knownIds?.has(DEFEAT_SCENE_ID) && scene.id !== DEFEAT_SCENE_ID) return false;
    if (!combat) return dead || !scene.enemy;
    const rewarded = story.chapters && isChapterEnd(scene.id) && !dead;
    if (combat.defeated !== dead || (!rewarded && (combat.heroAttack !== stats.attack ||
        combat.heroDefense !== stats.defense)) || (knownIds && !knownIds.has(combat.sourceSceneId))) {
      return false;
    }
    if (combat.sourceSceneId === scene.id) {
      if (!scene.enemy || !STAT_KEYS.every((k) => scene.enemy[k] === combat.enemyStats[k])) return false;
    } else if (!dead || scene.id !== DEFEAT_SCENE_ID) {
      return false;
    }
    const hit = Math.max(0, combat.enemyStats.attack - combat.heroDefense);
    const counter = combat.defeatedAtStep !== 1 && combat.heroAttack <= combat.enemyStats.defense ? 1 : 0;
    if (combat.enemyHitDamage !== hit || combat.counterDamage !== counter) return false;
    if (!dead) return combat.defeatedAtStep === 0 && (rewarded || Number.isSafeInteger(stats.health + hit + counter));
    return combat.defeatedAtStep === 1 ? hit > 0
      : combat.defeatedAtStep === 2 && counter === 1 && hit < saved.maxHealth;
  }

  function createEmptyDeltas() {
    return {
      choice: { health: 0, attack: 0, defense: 0 },
      combat: { health: 0, attack: 0, defense: 0 }
    };
  }

  function parseSavedState(storageKey, story) {
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        (!Number.isSafeInteger(parsed.sceneId) || parsed.sceneId < 1) ||
        !parsed.stats ||
        typeof parsed.stats !== 'object'
      ) {
        return null;
      }

      const restoredStats = {};
      for (const key of STAT_KEYS) {
        if (!isStat(parsed.stats[key])) {
          return null;
        }
        restoredStats[key] = Math.max(0, parsed.stats[key]);
      }

      const restoredMaxHealth = parsed.maxHealth ?? MAX_HEALTH;
      const combat = sanitizeSavedCombat(parsed.combat);
      if (!isStat(restoredMaxHealth) ||
          (parsed.combat != null && !combat)) return null;

      return {
        sceneId: parsed.sceneId,
        stats: restoredStats,
        maxHealth: MAX_HEALTH,
        ...(story.chapters ? { chapter: chapterNumber(parsed.sceneId) ||
          (story.chapters.get(parsed.chapter) === true ? parsed.chapter : 1) } : {}),
        combat,
        flags: sanitizeFlags(parsed.flags, story.flagIds)
      };
    } catch (_err) {
      return null;
    }
  }

  function serializeState(state) {
    const payload = {
      sceneId: state.sceneId,
      stats: state.stats,
      maxHealth: state.maxHealth,
      flags: sanitizeFlags(state.flags)
    };
    if (state.combat) payload.combat = state.combat;
    if (state.chapter) payload.chapter = state.chapter;
    return JSON.stringify(payload);
  }

  function saveState(storageKey, state) {
    const encoded = serializeState(state);
    try {
      window.sessionStorage.setItem(storageKey, encoded);
    } catch (_err) {
      // Keep playing in memory, but do not revive the previous game on refresh.
      try {
        if (window.sessionStorage.getItem(storageKey) !== encoded) clearSavedState(storageKey);
      } catch (_blocked) { /* Storage unavailable. */ }
    }
  }

  function clearSavedState(storageKey) {
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch (_err) {
      // Ignore storage restrictions.
    }
  }

  function isModifiedFromStart(state, story) {
    if (state.sceneId !== story.startSceneId) {
      return true;
    }
    if (state.flags && Object.keys(state.flags).length > 0) {
      return true;
    }
    return STAT_KEYS.some((key) => state.stats[key] !== story.initialStats[key]);
  }

  function renderPlainText(container, text) {
    container.textContent = '';
    const normalized = String(text).replace(/\r\n/g, '\n');
    const paragraphs = normalized.split(/\n{2,}/);

    for (const paragraph of paragraphs) {
      const trimmed = paragraph.trim();
      if (!trimmed) {
        continue;
      }
      const p = document.createElement('p');
      const lines = trimmed.split('\n');
      lines.forEach((line, index) => {
        if (index > 0) {
          p.appendChild(document.createElement('br'));
        }
        p.appendChild(document.createTextNode(line));
      });
      container.appendChild(p);
    }
  }

  function extractImageAttachedAudio(media) {
    if (!media || typeof media !== 'object') {
      return null;
    }
    const raw = media.audio;
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      return trimmed ? { src: trimmed, alt: '' } : null;
    }
    if (raw && typeof raw === 'object' && typeof raw.src === 'string') {
      const trimmed = raw.src.trim();
      return trimmed ? { src: trimmed, alt: raw.alt } : null;
    }
    return null;
  }

  function renderMedia(container, media, lang, ui) {
    container.querySelectorAll('audio, video').forEach((el) => {
      try {
        el.pause();
      } catch (_err) {
        // Ignore pause errors on detached elements.
      }
    });
    container.textContent = '';

    if (!media || typeof media !== 'object') {
      container.hidden = true;
      return { usedHungarianFallback: false };
    }

    const src = typeof media.src === 'string' ? media.src.trim() : '';
    const mediaType = detectMediaType(media);
    const attachedAudio = mediaType === 'image' ? extractImageAttachedAudio(media) : null;
    const hasSafeAttachedAudio = Boolean(attachedAudio && isSafeAudioSrc(attachedAudio.src));

    if (!src && !hasSafeAttachedAudio) {
      container.hidden = true;
      return { usedHungarianFallback: false };
    }

    const youtubeId = mediaType === 'video' ? parseYouTubeVideoId(src) : null;
    const hasSafeImage = mediaType === 'image' && Boolean(src) && isSafeImageSrc(src);

    if (mediaType === 'image' && !hasSafeImage && !hasSafeAttachedAudio) {
      container.hidden = true;
      return { usedHungarianFallback: false };
    }
    if (mediaType === 'audio' && !isSafeAudioSrc(src)) {
      container.hidden = true;
      return { usedHungarianFallback: false };
    }
    if (mediaType === 'video' && !youtubeId && !isSafeRelativePath(src)) {
      container.hidden = true;
      return { usedHungarianFallback: false };
    }

    const figure = document.createElement('figure');
    if (mediaType === 'audio') {
      figure.className = 'storyteller-media storyteller-media--audio';
    } else if (mediaType === 'image' && hasSafeAttachedAudio) {
      figure.className = 'storyteller-media storyteller-media--image-audio';
    } else {
      figure.className = 'storyteller-media';
    }

    const showTargetFallback = (targetEl) => {
      targetEl.textContent = '';
      const fallback = document.createElement('p');
      fallback.className = 'storyteller-media-fallback';
      fallback.textContent = ui.errors.mediaLoadFailed;
      targetEl.appendChild(fallback);
    };

    const resolvedAltObj = resolveLocalizedText(media.alt, lang);
    const resolvedAlt = resolvedAltObj.text;
    let usedHungarianFallback = false;

    if (mediaType === 'audio') {
      if (resolvedAlt.trim()) {
        const caption = document.createElement('figcaption');
        caption.className = 'storyteller-audio-caption';
        caption.textContent = resolvedAlt.trim();
        if (resolvedAltObj.usedHungarianFallback) {
          caption.setAttribute('lang', 'hu');
          usedHungarianFallback = true;
        }
        figure.appendChild(caption);
      }

      const audio = document.createElement('audio');
      audio.className = 'storyteller-audio-el';
      audio.controls = true;
      audio.preload = 'metadata';
      audio.setAttribute('src', src);
      audio.setAttribute('aria-label', resolvedAlt.trim() || ui.narrationAudioAria);
      audio.addEventListener('error', () => showTargetFallback(figure), { once: true });
      figure.appendChild(audio);
    } else if (mediaType === 'video' && youtubeId) {
      const embedUrl = new URL(`https://www.youtube-nocookie.com/embed/${youtubeId}`);
      embedUrl.searchParams.set('rel', '0');
      if (lang === 'en') {
        embedUrl.searchParams.set('cc_load_policy', '1');
        embedUrl.searchParams.set('cc_lang_pref', 'en');
        embedUrl.searchParams.set('hl', 'en');
      } else {
        embedUrl.searchParams.set('hl', 'hu');
      }

      const wrap = document.createElement('div');
      wrap.className = 'storyteller-embed-wrap';

      const iframe = document.createElement('iframe');
      iframe.className = 'storyteller-embed-frame';
      iframe.src = embedUrl.toString();
      iframe.title = resolvedAlt.trim() || (lang === 'hu' ? 'Beágyazott YouTube videó' : 'Embedded YouTube video');
      iframe.loading = 'lazy';
      iframe.allowFullscreen = true;
      iframe.setAttribute(
        'allow',
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
      );
      iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');

      wrap.appendChild(iframe);
      figure.appendChild(wrap);
    } else if (mediaType === 'video') {
      const video = document.createElement('video');
      video.className = 'storyteller-media-el';
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.setAttribute('src', src);
      if (typeof media.poster === 'string' && isSafeImageSrc(media.poster)) {
        video.setAttribute('poster', media.poster.trim());
      }
      if (resolvedAlt.trim()) {
        video.setAttribute('aria-label', resolvedAlt.trim());
      }

      const enSubtitleSrc =
        lang === 'en' &&
        media.subtitles &&
        typeof media.subtitles === 'object' &&
        typeof media.subtitles.en === 'string'
          ? media.subtitles.en.trim()
          : '';

      if (enSubtitleSrc && isSafeRelativePath(enSubtitleSrc)) {
        const track = document.createElement('track');
        track.kind = 'subtitles';
        track.srclang = 'en';
        track.label = 'English';
        track.src = enSubtitleSrc;
        track.default = true;
        video.appendChild(track);

        const enableTrack = () => {
          if (track.track && track.track.mode !== 'showing') {
            track.track.mode = 'showing';
          }
        };
        if (track.track) {
          track.track.mode = 'showing';
        }
        video.addEventListener('loadedmetadata', enableTrack, { once: true });
        track.addEventListener('load', enableTrack, { once: true });
      }

      video.addEventListener('error', () => showTargetFallback(figure), { once: true });
      figure.appendChild(video);
    } else {
      if (hasSafeImage) {
        const imgWrap = document.createElement('div');
        imgWrap.className = 'storyteller-media-img-wrap';

        const img = document.createElement('img');
        img.className = 'storyteller-media-el';
        if (isSafeHttpsUrl(src)) {
          img.referrerPolicy = 'no-referrer';
        }
        img.setAttribute('src', src);
        img.alt = resolvedAlt;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', () => showTargetFallback(imgWrap), { once: true });
        imgWrap.appendChild(img);
        figure.appendChild(imgWrap);
      }

      if (hasSafeAttachedAudio) {
        const audioBar = document.createElement('div');
        audioBar.className = hasSafeImage
          ? 'storyteller-media-audio-bar'
          : 'storyteller-media-audio-bar storyteller-media-audio-bar--solo';
        audioBar.setAttribute('data-st-image-audio', '');

        const audioAltRes = resolveLocalizedText(attachedAudio.alt, lang);
        if (audioAltRes.text.trim()) {
          const audioCap = document.createElement('div');
          audioCap.className = 'storyteller-audio-caption';
          audioCap.textContent = audioAltRes.text.trim();
          if (audioAltRes.usedHungarianFallback) {
            audioCap.setAttribute('lang', 'hu');
            usedHungarianFallback = true;
          }
          audioBar.appendChild(audioCap);
        }

        const audio = document.createElement('audio');
        audio.className = 'storyteller-audio-el';
        audio.controls = true;
        audio.preload = 'metadata';
        audio.setAttribute('src', attachedAudio.src);
        audio.setAttribute('aria-label', audioAltRes.text.trim() || ui.narrationAudioAria);
        audio.addEventListener('error', () => showTargetFallback(audioBar), { once: true });
        audioBar.appendChild(audio);
        figure.appendChild(audioBar);
      }
    }

    container.appendChild(figure);
    container.hidden = false;
    return { usedHungarianFallback };
  }

  function renderEnemyBox(container, scene, combat, lang, ui) {
    container.textContent = '';

    const sceneEnemy = getSceneEnemy(scene);
    const isCombatDefeatView = Boolean(
      !sceneEnemy && scene && scene.id === DEFEAT_SCENE_ID && combat && combat.defeated
    );

    if (!sceneEnemy && !isCombatDefeatView) {
      container.hidden = true;
      return { usedHungarianFallback: false };
    }

    const matchingCombat =
      combat && (isCombatDefeatView || (scene && combat.sourceSceneId === scene.id)) ? combat : null;

    const enemyNameSource = sceneEnemy ? sceneEnemy.name : matchingCombat.enemyName;
    const enemyStats = sceneEnemy ? sceneEnemy : matchingCombat.enemyStats;
    const nameRes = resolveLocalizedText(enemyNameSource, lang);
    const tookDamage = Boolean(
      matchingCombat && (matchingCombat.enemyHitDamage > 0 || matchingCombat.counterDamage > 0)
    );

    container.className = tookDamage || isCombatDefeatView
      ? 'storyteller-enemy-box'
      : 'storyteller-enemy-box storyteller-enemy-box--safe';

    const header = document.createElement('div');
    header.className = 'storyteller-enemy-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'storyteller-enemy-title-group';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'storyteller-enemy-eyebrow';
    eyebrow.textContent = ui.enemyLabel;
    titleGroup.appendChild(eyebrow);

    const nameEl = document.createElement('h3');
    nameEl.className = 'storyteller-enemy-name';
    nameEl.textContent = nameRes.text || ui.enemyLabel;
    if (nameRes.usedHungarianFallback) {
      nameEl.setAttribute('lang', 'hu');
    }
    titleGroup.appendChild(nameEl);
    header.appendChild(titleGroup);

    const statsRow = document.createElement('div');
    statsRow.className = 'storyteller-enemy-stats';
    for (const key of STAT_KEYS) {
      const chip = document.createElement('span');
      chip.className = 'storyteller-enemy-stat';
      chip.appendChild(document.createTextNode(`${ui.enemyStatLabels[key]} `));
      const strong = document.createElement('strong');
      strong.setAttribute(`data-st-enemy-${key}`, '');
      strong.textContent = String(enemyStats[key]);
      chip.appendChild(strong);
      statsRow.appendChild(chip);
    }
    header.appendChild(statsRow);
    container.appendChild(header);

    if (matchingCombat) {
      const logList = document.createElement('ul');
      logList.className = 'storyteller-combat-log';
      logList.setAttribute('data-st-combat-log', '');

      const li1 = document.createElement('li');
      if (matchingCombat.enemyHitDamage > 0) {
        li1.className = 'storyteller-combat-line storyteller-combat-line--hit';
        li1.textContent = ui.combat.enemyHit(
          matchingCombat.enemyStats.attack,
          matchingCombat.heroDefense,
          matchingCombat.enemyHitDamage
        );
      } else {
        li1.className = 'storyteller-combat-line storyteller-combat-line--block';
        li1.textContent = ui.combat.enemyBlocked(
          matchingCombat.enemyStats.attack,
          matchingCombat.heroDefense
        );
      }
      logList.appendChild(li1);

      if (matchingCombat.defeatedAtStep !== 1) {
        const li2 = document.createElement('li');
        if (matchingCombat.counterDamage > 0) {
          li2.className = 'storyteller-combat-line storyteller-combat-line--hit';
          li2.textContent = ui.combat.heroCounterWeak(
            matchingCombat.heroAttack,
            matchingCombat.enemyStats.defense
          );
        } else {
          li2.className = 'storyteller-combat-line storyteller-combat-line--block';
          li2.textContent = ui.combat.heroCounterStrong(
            matchingCombat.heroAttack,
            matchingCombat.enemyStats.defense
          );
        }
        logList.appendChild(li2);
      }

      if (matchingCombat.defeated) {
        const li3 = document.createElement('li');
        li3.className = 'storyteller-combat-line storyteller-combat-line--hit';
        li3.textContent = ui.combat.defeatedSummary;
        logList.appendChild(li3);
      }

      container.appendChild(logList);
    }

    container.hidden = false;
    return { usedHungarianFallback: Boolean(lang === 'en' && nameRes.usedHungarianFallback) };
  }

  function initStoryteller(root) {
    const lang = getLanguage(root);
    const ui = MESSAGES[lang] || MESSAGES.en;
    const storySrc = root.getAttribute('data-story-src');
    const storageKey = root.getAttribute('data-storage-key') || `storyteller_state_${lang}`;

    const cardEl = root.querySelector('[data-st-app]');
    const siteHeaderEl = document.querySelector('.site-header');
    const jumpBarEl = root.querySelector('[data-st-jump-bar]');
    const jumpSelectEl = root.querySelector('[data-st-jump-select]');
    const jumpBtnEl = root.querySelector('[data-st-jump-btn]');
    const chapterSelectEl = root.querySelector('[data-st-chapter-select]');
    const loadingEl = root.querySelector('[data-st-loading]');
    const errorEl = root.querySelector('[data-st-error]');
    const sceneEl = root.querySelector('[data-st-scene]');
    const sceneBadgeEl = root.querySelector('[data-st-scene-badge]');
    const fallbackNoticeEl = root.querySelector('[data-st-fallback-notice]');
    const titleEl = root.querySelector('[data-st-title]');
    const mediaEl = root.querySelector('[data-st-media]');
    const textEl = root.querySelector('[data-st-text]');
    const enemyEl = root.querySelector('[data-st-enemy]');
    const statusEl = root.querySelector('[data-st-status]');
    const actionsEl = root.querySelector('[data-st-actions]');
    const inlineRestartBtn = root.querySelector('[data-st-restart-inline]');

    const statValueEls = {};
    const statDeltaEls = {};
    const statCardEls = {};
    for (const key of STAT_KEYS) {
      statValueEls[key] = root.querySelector(`[data-st-stat="${key}"]`);
      statDeltaEls[key] = root.querySelector(`[data-st-delta="${key}"]`);
      statCardEls[key] = root.querySelector(`[data-st-stat-card="${key}"]`);
    }

    let story = null;
    let sceneMap = null;
    let chunkDefs = [];
    let knownSceneIds = null;
    let sceneIndex = null;
    let manifestBaseUrl = null;
    const loadedChunkFiles = new Set();
    const inflightChunks = new Map();
    let state = null;
    let lastDeltas = createEmptyDeltas();
    let isTransitioning = false;
    let renderedChapter = null;

    // A cached history entry can predate a restart in this same tab.
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted || !state) return;
      try {
        if (window.sessionStorage.getItem(storageKey) !== serializeState(state)) {
          window.location.reload();
        }
      } catch (_blocked) { /* Keep the in-memory game. */ }
    });

    function showError(message, hideScene) {
      if (loadingEl) {
        loadingEl.hidden = true;
      }
      if (hideScene && sceneEl) {
        sceneEl.hidden = true;
      }
      if (errorEl) {
        errorEl.textContent = message;
        errorEl.hidden = false;
      }
    }

    function clearError() {
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
      }
    }

    function findChunkForSceneId(sceneId) {
      if (!isFiniteNumber(sceneId) || chunkDefs.length === 0) {
        return null;
      }
      for (const chunk of chunkDefs) {
        if (chunk.sceneIdsSet && chunk.sceneIdsSet.has(sceneId)) {
          return chunk;
        }
      }
      for (const chunk of chunkDefs) {
        if (!chunk.sceneIdsSet && sceneId >= chunk.fromId && sceneId <= chunk.toId) {
          return chunk;
        }
      }
      return null;
    }

    function hasDefeatScene() {
      if (sceneMap && sceneMap.has(DEFEAT_SCENE_ID)) {
        return true;
      }
      if (knownSceneIds) {
        return knownSceneIds.has(DEFEAT_SCENE_ID);
      }
      return Boolean(findChunkForSceneId(DEFEAT_SCENE_ID));
    }

    function loadChunk(chunk) {
      if (loadedChunkFiles.has(chunk.file)) {
        return Promise.resolve();
      }
      if (inflightChunks.has(chunk.file)) {
        return inflightChunks.get(chunk.file);
      }

      const chunkUrl = new URL(chunk.file, manifestBaseUrl).toString();
      const promise = fetch(chunkUrl, { cache: 'no-cache' })
        .then((response) => {
          if (!response.ok) {
            const err = new Error(`HTTP ${response.status}`);
            err.stErrorType = 'load';
            throw err;
          }
          return response.json();
        })
        .then((chunkData) => {
          const validScenes = validateChunkData(chunkData, story.flagIds);
          if (!validScenes || (chunkData.fromId !== undefined && chunkData.fromId !== chunk.fromId) ||
              (chunkData.toId !== undefined && chunkData.toId !== chunk.toId)) {
            const err = new Error('Invalid chunk data');
            err.stErrorType = 'invalid';
            throw err;
          }
          for (const sc of validScenes) {
            if (!validChapterScene(sc, story, knownSceneIds) || sceneMap.has(sc.id) || sc.id < chunk.fromId || sc.id > chunk.toId ||
                (chunk.sceneIdsSet && !chunk.sceneIdsSet.has(sc.id))) {
              const err = new Error(`Duplicate scene ID across chunks: ${sc.id}`);
              err.stErrorType = 'invalid';
              throw err;
            }
          }
          if (chunk.sceneIdsSet && validScenes.length !== chunk.sceneIdsSet.size) {
            const err = new Error('Incomplete chunk');
            err.stErrorType = 'invalid';
            throw err;
          }
          for (const sc of validScenes) {
            sceneMap.set(sc.id, sc);
          }
          loadedChunkFiles.add(chunk.file);
        })
        .finally(() => {
          inflightChunks.delete(chunk.file);
        });

      inflightChunks.set(chunk.file, promise);
      return promise;
    }

    async function ensureSceneLoaded(sceneId) {
      if (!isFiniteNumber(sceneId) || !sceneMap) {
        return null;
      }
      if (sceneMap.has(sceneId)) {
        return sceneMap.get(sceneId);
      }
      const chunk = findChunkForSceneId(sceneId);
      if (!chunk) {
        return null;
      }
      await loadChunk(chunk);
      return sceneMap.get(sceneId) || null;
    }

    function getErrorMessageForChunkError(err) {
      if (err && (err.stErrorType === 'invalid' || err instanceof SyntaxError)) {
        return ui.errors.invalidData;
      }
      return window.location && window.location.protocol === 'file:'
        ? ui.errors.fileProtocolBlocked
        : ui.errors.loadFailed;
    }

    function setActionsBusy(busy) {
      if (actionsEl) {
        actionsEl.querySelectorAll('button').forEach((btn) => {
          btn.disabled = busy;
        });
      }
      if (jumpBtnEl) {
        jumpBtnEl.disabled = busy;
      }
      if (inlineRestartBtn) {
        inlineRestartBtn.disabled = busy;
      }
      if (chapterSelectEl) chapterSelectEl.disabled = busy;
    }

    function renderStats() {
      for (const key of STAT_KEYS) {
        if (statValueEls[key]) {
          statValueEls[key].textContent = String(state.stats[key]);
        }
        if (statDeltaEls[key]) {
          statDeltaEls[key].className = 'storyteller-stat-delta';
          statDeltaEls[key].textContent = '';

          const entries = [];
          const choiceDelta = lastDeltas && lastDeltas.choice ? lastDeltas.choice[key] || 0 : 0;
          const combatDelta = lastDeltas && lastDeltas.combat ? lastDeltas.combat[key] || 0 : 0;
          const rewardDelta = lastDeltas && lastDeltas.reward ? lastDeltas.reward[key] || 0 : 0;
          if (choiceDelta !== 0) {
            entries.push({ value: choiceDelta, source: 'choice' });
          }
          if (combatDelta !== 0) {
            entries.push({ value: combatDelta, source: 'combat' });
          }
          if (rewardDelta !== 0) entries.push({ value: rewardDelta, source: 'reward' });

          for (const entry of entries) {
            const chip = document.createElement('span');
            const formatted = entry.value > 0 ? `+${entry.value}` : String(entry.value);
            chip.className =
              entry.value > 0
                ? 'storyteller-stat-delta-item storyteller-stat-delta-item--up'
                : 'storyteller-stat-delta-item storyteller-stat-delta-item--down';
            chip.setAttribute('data-st-delta-source', entry.source);
            chip.title = ui.deltaTooltips[entry.source](formatted);
            chip.textContent = formatted;
            statDeltaEls[key].appendChild(chip);
          }
        }
      }

      if (statCardEls.health) {
        statCardEls.health.setAttribute('data-st-danger', state.stats.health <= 0 ? 'true' : 'false');
      }

    }

    async function enterScene(targetId, startingStats, choiceDeltas, currentFlags) {
      let finalSceneId = targetId;
      let finalStats = {
        health: startingStats.health,
        attack: startingStats.attack,
        defense: startingStats.defense
      };
      const chapter = story.chapters ? chapterNumber(targetId) || state?.chapter || 1 : null;
      const nextFlags = story.chapters && chapter !== state?.chapter ? {} : cloneFlags(currentFlags);
      let combatResult = null;
      const combatDeltas = { health: 0, attack: 0, defense: 0 };
      const rewardDeltas = { health: 0, attack: 0, defense: 0 };

      if (finalStats.health <= 0) {
        if (hasDefeatScene()) {
          const defeatScene = await ensureSceneLoaded(DEFEAT_SCENE_ID);
          if (defeatScene) finalSceneId = DEFEAT_SCENE_ID;
          else if (knownSceneIds && knownSceneIds.has(DEFEAT_SCENE_ID)) throw new Error('Missing defeat scene');
        }
      } else {
        const targetScene = await ensureSceneLoaded(targetId);
        const enemy = getSceneEnemy(targetScene);
        if (enemy) {
          const beforeCombatHealth = finalStats.health;
          const outcome = resolveEnemyCombat(finalStats, enemy);
          finalStats = outcome.stats;
          combatDeltas.health = finalStats.health - beforeCombatHealth;
          combatResult = {
            ...outcome.combat,
            sourceSceneId: targetId
          };
          if (outcome.combat.defeated && hasDefeatScene()) {
            const defeatScene = await ensureSceneLoaded(DEFEAT_SCENE_ID);
            if (defeatScene) finalSceneId = DEFEAT_SCENE_ID;
            else if (knownSceneIds && knownSceneIds.has(DEFEAT_SCENE_ID)) throw new Error('Missing defeat scene');
          }
        }
        if (story.chapters && isChapterEnd(targetId) && finalStats.health > 0) {
          if (!validEndStats(targetScene.chapterEndStats)) throw new Error('Invalid chapter reward');
          for (const key of STAT_KEYS) {
            rewardDeltas[key] = targetScene.chapterEndStats[key] - finalStats[key];
            finalStats[key] = targetScene.chapterEndStats[key];
          }
        }
      }

      const deltas = {
        choice: {
          health: choiceDeltas ? choiceDeltas.health || 0 : 0,
          attack: choiceDeltas ? choiceDeltas.attack || 0 : 0,
          defense: choiceDeltas ? choiceDeltas.defense || 0 : 0
        },
        combat: combatDeltas,
        reward: rewardDeltas
      };

      return {
        state: {
          sceneId: finalSceneId,
          stats: finalStats,
          maxHealth: MAX_HEALTH,
          ...(chapter ? { chapter } : {}),
          combat: combatResult,
          flags: nextFlags
        },
        deltas
      };
    }

    function createRestartButton() {
      const wrap = document.createElement('div');
      wrap.className = 'storyteller-restart-wrap';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'storyteller-restart-btn';
      btn.setAttribute('data-st-restart', '');
      btn.textContent = ui.restart;
      btn.addEventListener('click', handleRestart);

      wrap.appendChild(btn);
      return wrap;
    }

    function renderChapterSelect() {
      if (!chapterSelectEl || !story.chapters) return;
      if (!chapterSelectEl.options.length) {
        const available = Array.from(story.chapters.keys()).filter(n => story.chapters.get(n)).sort((a, b) => a - b);
        for (const number of available) {
          const option = document.createElement('option');
          option.value = String(number);
          option.textContent = ui.chapter(number);
          chapterSelectEl.appendChild(option);
        }
      }
      chapterSelectEl.hidden = !chapterSelectEl.options.length;
      if (renderedChapter !== state.chapter) {
        chapterSelectEl.value = String(state.chapter);
        renderedChapter = state.chapter;
      }
    }

    async function chapterStartStats(number) {
      if (!story.chapters || number === 1) return story.initialStats;
      const endScene = await ensureSceneLoaded((number - 1) * 100);
      if (!endScene || !validEndStats(endScene.chapterEndStats)) {
        const err = new Error('Missing chapter reward');
        err.stErrorType = 'invalid';
        throw err;
      }
      return endScene.chapterEndStats;
    }

    function renderJumpBar() {
      if (!jumpBarEl || !jumpSelectEl) {
        return;
      }
      if (!story || !story.enableSceneJump) {
        jumpBarEl.hidden = true;
        jumpSelectEl.textContent = '';
        return;
      }

      if (jumpSelectEl.options.length === 0) {
        let entries = [];
        if (Array.isArray(sceneIndex) && sceneIndex.length > 0) {
          entries = sceneIndex.slice().sort((a, b) => a.id - b.id);
        } else if (chunkDefs.length === 0) {
          entries = Array.from(sceneMap.values())
            .sort((a, b) => a.id - b.id)
            .map((sc) => ({ id: sc.id, title: sc.title }));
        } else if (knownSceneIds && knownSceneIds.size > 0) {
          entries = Array.from(knownSceneIds)
            .sort((a, b) => a - b)
            .map((id) => {
              const loaded = sceneMap.get(id);
              return { id, title: loaded ? loaded.title : '' };
            });
        } else {
          entries = Array.from(sceneMap.values())
            .sort((a, b) => a.id - b.id)
            .map((sc) => ({ id: sc.id, title: sc.title }));
        }

        for (const sc of entries) {
          if (!isPlayableScene(sc.id, story)) continue;
          const opt = document.createElement('option');
          opt.value = String(sc.id);
          const resolved = resolveLocalizedText(sc.title, lang);
          opt.textContent = resolved.text ? `#${sc.id} – ${resolved.text}` : `#${sc.id}`;
          jumpSelectEl.appendChild(opt);
        }
      }

      jumpSelectEl.value = String(state.sceneId);
      if (jumpSelectEl.value !== String(state.sceneId) && sceneMap && sceneMap.has(state.sceneId)) {
        const currentSc = sceneMap.get(state.sceneId);
        const opt = document.createElement('option');
        opt.value = String(currentSc.id);
        const resolved = resolveLocalizedText(currentSc.title, lang);
        opt.textContent = resolved.text ? `#${currentSc.id} – ${resolved.text}` : `#${currentSc.id}`;
        jumpSelectEl.appendChild(opt);
        jumpSelectEl.value = String(currentSc.id);
      }
      jumpBarEl.hidden = false;
    }

    async function handleJump() {
      if (isTransitioning || !story || !story.enableSceneJump || !sceneMap || !state || !jumpSelectEl) {
        return;
      }
      const rawVal = jumpSelectEl.value;
      const targetId = Number(rawVal);
      if (!isFiniteNumber(targetId) || !isPlayableScene(targetId, story)) {
        showError(ui.errors.missingNextScene(rawVal), false);
        return;
      }

      isTransitioning = true;
      setActionsBusy(true);
      try {
        clearError();
        const targetScene = await ensureSceneLoaded(targetId);
        if (!targetScene) {
          showError(ui.errors.missingNextScene(rawVal), false);
          return;
        }
        const baseStats = {
          health: state.stats.health <= 0 && targetId !== DEFEAT_SCENE_ID ? story.initialStats.health : state.stats.health,
          attack: state.stats.attack,
          defense: state.stats.defense
        };
        const entered = await enterScene(targetId, baseStats, null, state.flags);
        state = entered.state;
        lastDeltas = entered.deltas;
        saveState(storageKey, state);
        render(true);
      } catch (err) {
        showError(getErrorMessageForChunkError(err), false);
      } finally {
        isTransitioning = false;
        setActionsBusy(false);
      }
    }

    function render(shouldFocusTitle) {
      const scene = sceneMap.get(state.sceneId);
      if (!scene) {
        showError(ui.errors.missingNextScene(state.sceneId), true);
        return;
      }

      if (loadingEl) {
        loadingEl.hidden = true;
      }

      renderJumpBar();
      renderChapterSelect();
      renderStats();

      if (sceneBadgeEl) {
        sceneBadgeEl.textContent = ui.sceneBadge(scene.id);
      }

      const titleRes = resolveLocalizedText(scene.title, lang);
      const textRes = resolveLocalizedText(scene.text, lang);
      let hasHungarianFallback =
        lang === 'en' && (titleRes.usedHungarianFallback || textRes.usedHungarianFallback);

      if (titleEl) {
        titleEl.textContent = titleRes.text;
        titleEl.setAttribute('tabindex', '-1');
        if (titleRes.usedHungarianFallback) {
          titleEl.setAttribute('lang', 'hu');
        } else {
          titleEl.removeAttribute('lang');
        }
      }

      if (mediaEl) {
        const mediaRes = renderMedia(mediaEl, scene.media, lang, ui);
        if (lang === 'en' && mediaRes.usedHungarianFallback) {
          hasHungarianFallback = true;
        }
      }

      if (textEl) {
        if (textRes.text.trim().length > 0) {
          renderPlainText(textEl, textRes.text);
          textEl.hidden = false;
          if (textRes.usedHungarianFallback) {
            textEl.setAttribute('lang', 'hu');
          } else {
            textEl.removeAttribute('lang');
          }
        } else {
          textEl.textContent = '';
          textEl.removeAttribute('lang');
          textEl.hidden = true;
        }
      }

      if (enemyEl) {
        const enemyRes = renderEnemyBox(enemyEl, scene, state.combat, lang, ui);
        if (lang === 'en' && enemyRes.usedHungarianFallback) {
          hasHungarianFallback = true;
        }
      }

      const visibleChoices = getVisibleChoices(scene, state.flags, lang);
      const isDefeat = state.stats.health <= 0;
      const isEnding = visibleChoices.length === 0;

      if (statusEl) {
        statusEl.className = 'storyteller-status-banner';
        if (isDefeat) {
          statusEl.textContent = ui.defeatNotice;
          statusEl.classList.add('storyteller-status-banner--defeat');
          statusEl.hidden = false;
        } else if (isEnding) {
          statusEl.textContent = ui.endingNotice;
          statusEl.classList.add('storyteller-status-banner--ending');
          statusEl.hidden = false;
        } else {
          statusEl.textContent = '';
          statusEl.hidden = true;
        }
      }

      if (actionsEl) {
        actionsEl.textContent = '';
        if (isDefeat || isEnding) {
          actionsEl.appendChild(createRestartButton());
        } else {
          const choicesGrid = document.createElement('div');
          choicesGrid.className =
            visibleChoices.length === 1 ? 'storyteller-choices storyteller-choices--single' : 'storyteller-choices';

          visibleChoices.forEach((choice, index) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'storyteller-choice-btn';
            btn.setAttribute('data-st-choice-index', String(index));

            if (visibleChoices.length > 1) {
              const numBadge = document.createElement('span');
              numBadge.className = 'storyteller-choice-index';
              numBadge.setAttribute('aria-hidden', 'true');
              numBadge.textContent = String(index + 1);
              btn.appendChild(numBadge);
            }

            const choiceTextRes = resolveLocalizedText(choice ? choice.text : '', lang);
            if (lang === 'en' && choiceTextRes.usedHungarianFallback) {
              hasHungarianFallback = true;
            }

            const label = document.createElement('span');
            label.className = 'storyteller-choice-text';
            label.textContent = choiceTextRes.text;
            if (choiceTextRes.usedHungarianFallback) {
              label.setAttribute('lang', 'hu');
            }

            const arrow = document.createElement('span');
            arrow.className = 'storyteller-choice-arrow';
            arrow.setAttribute('aria-hidden', 'true');
            arrow.textContent = '→';

            btn.appendChild(label);
            btn.appendChild(arrow);
            btn.addEventListener('click', () => handleChoice(choice));

            choicesGrid.appendChild(btn);
          });

          actionsEl.appendChild(choicesGrid);
        }
      }

      if (fallbackNoticeEl) {
        if (lang === 'en' && hasHungarianFallback && ui.translationFallbackNotice) {
          fallbackNoticeEl.textContent = ui.translationFallbackNotice;
          fallbackNoticeEl.hidden = false;
        } else {
          fallbackNoticeEl.textContent = '';
          fallbackNoticeEl.hidden = true;
        }
      }

      if (inlineRestartBtn) {
        inlineRestartBtn.hidden = story.chapters ? false : isDefeat || isEnding || !isModifiedFromStart(state, story);
      }

      if (sceneEl) {
        sceneEl.hidden = false;
      }

      if (shouldFocusTitle) {
        if (cardEl && typeof cardEl.getBoundingClientRect === 'function') {
          const rect = cardEl.getBoundingClientRect();
          const headerPosition = siteHeaderEl ? window.getComputedStyle(siteHeaderEl).position : '';
          const headerBottom = ['sticky', 'fixed'].includes(headerPosition)
            ? Math.max(0, siteHeaderEl.getBoundingClientRect().bottom)
            : 0;
          const scrollOffset = headerBottom > 0 ? headerBottom + 12 : 0;
          if (rect.top < scrollOffset) {
            window.scrollTo({
              top: Math.max(0, window.scrollY + rect.top - scrollOffset),
              behavior: 'smooth'
            });
          }
        }
        if (titleEl && typeof titleEl.focus === 'function') {
          titleEl.focus({ preventScroll: true });
        }
      }
    }

    async function handleChoice(choice) {
      if (isTransitioning || !story || !sceneMap || !state ||
          state.stats.health <= 0 ||
          !getVisibleChoices(sceneMap.get(state.sceneId), state.flags, lang).includes(choice)) {
        return;
      }
      isTransitioning = true;
      setActionsBusy(true);

      try {
        clearError();

        const nextId = choice && isFiniteNumber(choice.nextId) ? choice.nextId : null;
        if (nextId === null || !isPlayableScene(nextId, story)) {
          const shownId = choice && choice.nextId !== undefined ? String(choice.nextId) : '?';
          showError(ui.errors.missingNextScene(shownId), false);
          return;
        }

        const targetScene = await ensureSceneLoaded(nextId);
        if (!targetScene) {
          showError(ui.errors.missingNextScene(String(nextId)), false);
          return;
        }

        const effects = choice && choice.effects && typeof choice.effects === 'object' ? choice.effects : {};
        const afterChoiceStats = {};
        const choiceDeltas = { health: 0, attack: 0, defense: 0 };

        for (const key of STAT_KEYS) {
          const prevVal = state.stats[key];
          const delta = isFiniteNumber(effects[key]) ? effects[key] : 0;
          afterChoiceStats[key] = Math.max(0, prevVal + delta);
          if (!Number.isSafeInteger(afterChoiceStats[key])) throw new Error('Invalid stat result');
          choiceDeltas[key] = afterChoiceStats[key] - prevVal;
        }

        const nextFlags = applyChoiceFlagChange(state.flags, choice);
        const entered = await enterScene(nextId, afterChoiceStats, choiceDeltas, nextFlags);
        state = entered.state;
        lastDeltas = entered.deltas;

        saveState(storageKey, state);
        render(true);
      } catch (err) {
        showError(getErrorMessageForChunkError(err), false);
      } finally {
        isTransitioning = false;
        setActionsBusy(false);
      }
    }

    async function handleRestart() {
      if (isTransitioning || !story || !sceneMap) {
        return;
      }
      isTransitioning = true;
      setActionsBusy(true);
      try {
        clearError();
        const number = story.chapters ? Number(chapterSelectEl?.value || state?.chapter || 1) : 1;
        if (story.chapters && story.chapters.get(number) !== true) return;
        const startId = story.chapters ? (number - 1) * 100 + 1 : story.startSceneId;
        const startScene = await ensureSceneLoaded(startId);
        if (!startScene) {
          showError(ui.errors.missingStartScene(startId), false);
          return;
        }
        const startStats = await chapterStartStats(number);
        const entered = await enterScene(
          startId,
          startStats,
          null,
          {}
        );
        state = entered.state;
        lastDeltas = entered.deltas;
        saveState(storageKey, state);
        render(true);
      } catch (err) {
        showError(getErrorMessageForChunkError(err), false);
      } finally {
        isTransitioning = false;
        setActionsBusy(false);
      }
    }

    if (inlineRestartBtn) {
      inlineRestartBtn.addEventListener('click', handleRestart);
    }

    if (jumpBtnEl) {
      jumpBtnEl.addEventListener('click', handleJump);
    }

    if (!storySrc) {
      showError(ui.errors.loadFailed, true);
      return;
    }

    manifestBaseUrl = new URL(storySrc, window.location.href);

    fetch(storySrc, { cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) {
          const err = new Error(`HTTP ${response.status}`);
          err.stErrorType = 'load';
          throw err;
        }
        return response.json();
      })
      .then(async (data) => {
        const validated = validateStoryData(data, ui);
        if (validated.error) {
          showError(validated.error, true);
          return;
        }
        story = validated.story;
        sceneMap = validated.sceneMap;
        chunkDefs = validated.chunks;
        knownSceneIds = validated.knownSceneIds;
        sceneIndex = validated.sceneIndex;
        if (story.chapters && !story.chapters.get(1)) {
          showError(ui.noAvailableChapters, true);
          return;
        }

        const saved = parseSavedState(storageKey, story);
        let restored = false;

        if (saved) {
          const savedSceneMayExist = knownSceneIds
            ? knownSceneIds.has(saved.sceneId)
            : sceneMap.has(saved.sceneId) || Boolean(findChunkForSceneId(saved.sceneId));
          if (savedSceneMayExist && isPlayableScene(saved.sceneId, story)) {
            const loadedSavedScene = await ensureSceneLoaded(saved.sceneId);
            if (loadedSavedScene && matchesSavedCombat(saved, loadedSavedScene, knownSceneIds, story)) {
              state = saved;
              lastDeltas = createEmptyDeltas();
              restored = true;
              saveState(storageKey, state);
            }
          }
        }

        if (!restored) {
          const startScene = await ensureSceneLoaded(story.startSceneId);
          if (!startScene) {
            showError(ui.errors.missingStartScene(story.startSceneId), true);
            return;
          }
          const entered = await enterScene(
            story.startSceneId,
            story.initialStats,
            null,
            {}
          );
          state = entered.state;
          lastDeltas = entered.deltas;
          saveState(storageKey, state);
        }

        clearError();
        render(false);
      })
      .catch((err) => {
        showError(getErrorMessageForChunkError(err), true);
      });
  }

  function boot() {
    const roots = document.querySelectorAll('[data-storyteller]');
    roots.forEach(initStoryteller);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
