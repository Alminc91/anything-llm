/* eslint-env jest, node */
// Gemeinsamer Test-Helfer der largeRequestPriority-Tests (Fixliste
// priority-chatbot R1, N3): vergleicht den gesendeten Body vollständig mit dem
// erwarteten, statt nur zu prüfen, ob der Schlüssel `priority` da ist.
//
// Der openai-Client schickt den Body als JSON.stringify(body). Gleiche
// Zeichenkette heißt deshalb gleiche Bytes auf der Leitung: gleiche Schlüssel,
// gleiche Werte, gleiche Reihenfolge. Schlüssel mit dem Wert undefined fallen
// dabei wie beim Senden weg.

/**
 * @param {object} actual - Body, den der gemockte Client bekommen hat
 * @param {object} expected - Body, wie er gesendet werden soll (für NAK-1:
 *   wie am Stand vor der Änderung), Schlüssel in Sendereihenfolge
 */
function expectSentBody(actual, expected) {
  // Zuerst als Objekt: im Fehlerfall zeigt Jest den Unterschied je Feld.
  expect(JSON.parse(JSON.stringify(actual))).toEqual(expected);
  // Dann byte-genau, mit Reihenfolge der Schlüssel.
  expect(JSON.stringify(actual)).toBe(JSON.stringify(expected));
}

module.exports = { expectSentBody };
