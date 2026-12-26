export const SLOTS = ['morning', 'after_breakfast', 'after_lunch', 'after_dinner'];

const SLOT_LABELS = {
  morning: 'Morning',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};

export function duplicateSlotMessage(slot) {
  const article = slot === 'morning' ? 'a' : 'an';
  return `You already have ${article} ${SLOT_LABELS[slot]} reading for this date.`;
}
