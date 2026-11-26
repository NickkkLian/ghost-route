/**
 * Add a hold to the list.
 * @param {Array} list
 * @param {Object} hold
 * @returns {Array} new list
 */
export function addHold(list, hold) {
  return [...list, hold];
}

/**
 * Remove a hold by id.
 * @param {Array} list
 * @param {number} id
 * @returns {Array} new list
 */
export function removeHold(list, id) {
  return list.filter(h => h.id !== id);
}

/**
 * Replace a hold by id with a patch.
 * @param {Array} list
 * @param {number} id
 * @param {Object} patch  partial hold object to merge
 * @returns {Array} new list
 */
export function replaceHold(list, id, patch) {
  return list.map(h => {
    if (h.id === id) {
      return { ...h, ...patch };
    }
    return h;
  });
}

/**
 * Serialise hold list to JSON string.
 * Coordinates are stored as fractions (0..1).
 * @param {Array} list
 * @returns {string}
 */
export function serialise(list) {
  return JSON.stringify(list, null, 2);
}

/**
 * Parse hold list from JSON string.
 * Returns empty list on parse failure.
 * @param {string} text
 * @returns {Array}
 */
export function parse(text) {
  if (!text) {
    return [];
  }
  
  try {
    const parsed = JSON.parse(text);
    
    // Validate it's an array
    if (!Array.isArray(parsed)) {
      return [];
    }
    
    // Validate each hold has required fields
    for (const hold of parsed) {
      if (typeof hold !== 'object' || hold === null) {
        return [];
      }
      // Basic validation - has id and colour
      if (typeof hold.id !== 'number' || typeof hold.colour !== 'string') {
        return [];
      }
    }
    
    return parsed;
  } catch (e) {
    return [];
  }
}
