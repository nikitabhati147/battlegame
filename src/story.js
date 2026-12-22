// The story, told by Sanjaya, who narrates the war in the Mahabharata.
// The places and people come from the epic, but the fights are arranged for this game: whoever the player
// picks takes on every one. The README lists what was changed.
// {hero} becomes the chosen fighter's name.
export const PROLOGUE = [
  ['Sanjaya', 'You ask me how it all came to Kurukshetra, my king. Then let me begin long before the armies, on a road with no torches.'],
  ['Sanjaya', 'The Pandavas had escaped a burning house and were hiding from those who lit it. One of them would not sleep.'],
  ['{hero}', 'Rest, all of you. I will keep watch tonight.'],
];

export const CHAPTERS = [
  {
    title: 'The Forest of Hidimba', arena: 'forest', enemy: 'hidimba', level: 0,
    before: [
      ['Sanjaya', 'The forest belonged to a rakshasa. He had smelled the sleepers from the top of a sal tree.'],
      ['Hidimba', 'Travellers! And one still awake. Good. I like to be introduced to my dinner.'],
      ['{hero}', 'Lower your voice. My family is sleeping.'],
      ['Hidimba', 'Then I will wake them with your screaming.'],
    ],
    after: [
      ['Hidimba', 'What are you? No traveller hits like that...'],
      ['Sanjaya', 'The sleepers never stirred. By morning the forest had a new story to whisper.'],
    ],
  },
  {
    title: 'The Five Sacred Waters', arena: 'river', enemy: 'varga', level: 0,
    before: [
      ['Sanjaya', 'Years later, by the southern sea, there were five holy bathing places that no pilgrim dared to enter.'],
      ['Varga', 'Turn back. Everyone who steps into this water is pulled under.'],
      ['{hero}', 'You are warning me? That is a strange thing for a crocodile to do.'],
      ['Varga', 'It is a strange curse. Only someone strong enough to drag me out can end it. Nobody ever has.'],
    ],
    after: [
      ['Varga', 'The scales are gone... I was an apsara once. I had forgotten the sound of my own voice.'],
      ['Sanjaya', 'Varga asked only one thing: that her four friends be freed too. By evening, pilgrims were bathing there again.'],
    ],
  },
  {
    title: 'The Hall of Illusions', arena: 'sabha', enemy: 'duryodhana', level: 1, mirror: true,
    before: [
      ['Sanjaya', 'The architect Maya built the Pandavas a hall where floors looked like water, and water looked like floors.'],
      ['Duryodhana', 'A pretty trick, this palace. You laughed when I fell in your pool. Let us see how you like it.'],
      ['Sanjaya', 'He was gone. In the polished crystal, only a reflection remained, and it raised its fists first.'],
      ['{hero}', 'So this is what others see when I am angry.'],
    ],
    after: [
      ['Sanjaya', 'The reflection bowed, and was only glass again. But an insult had been carried home from that hall.'],
      ['Sanjaya', 'It became a game of dice. The dice became thirteen years of exile. And the exile became a war.'],
    ],
  },
  {
    title: 'Kurukshetra', arena: 'kurukshetra', enemy: 'karna', level: 1,
    before: [
      ['Sanjaya', 'On the seventeenth day the dust was so thick that the sun looked like a coal. Under it stood Karna.'],
      ['Karna', 'They told me who my mother is. They offered me a kingdom to change sides. I am still here.'],
      ['{hero}', 'You could have been standing beside us.'],
      ['Karna', 'Duryodhana stood beside me when nobody else would. I pay my debts. Come.'],
    ],
    after: [
      ['Karna', 'Well fought. Tell her... tell our mother she still has five.'],
      ['Sanjaya', 'Nobody on either side cheered. The sun went down quickly that evening, as if it did not want to look.'],
    ],
  },
  {
    title: 'The Vow That Would Not Die', arena: 'night', enemy: 'amba', level: 2,
    before: [
      ['Sanjaya', 'That night nobody went near the field. The lamps there burned blue, my king, and no one had lit them.'],
      ['Amba', 'I was a princess of Kashi. Bhishma carried me away, and then no one would have me. Not even death.'],
      ['{hero}', 'Bhishma has fallen, Amba. You were born again to see it. Your vow is finished.'],
      ['Amba', 'She who was reborn has finished. I am what she left behind. Tell me, warrior... what does a vow do when it is over?'],
    ],
    after: [
      ['Amba', 'It is quiet. I had forgotten that it could be quiet.'],
      ['Sanjaya', 'In the morning there was a garland of lotuses on the mud. After all those years, the flowers had begun to wither.'],
    ],
  },
  {
    title: 'The Lake at Dawn', arena: 'lake', enemy: 'duryodhana', level: 2,
    before: [
      ['Sanjaya', 'After eighteen days one prince was left. He hid beneath a lake, turning its water solid with his art.'],
      ['{hero}', 'Come out, Duryodhana. Eleven armies followed you here. Do not let it end with you hiding.'],
      ['Duryodhana', 'I was resting, not hiding. I would do every bit of it again. Pick up your fists.'],
    ],
    after: [
      ['Duryodhana', 'I ruled the earth, and I had friends who died for me. Which of us... really won?'],
      ['Sanjaya', 'That is the question, my king. They won the kingdom. Then they walked home through a land of widows.'],
      ['Sanjaya', 'Remember that, whenever someone tells you this is only a story about winning.'],
    ],
  },
];

// After each chapter the player picks one blessing to keep.
export const BLESSINGS = {
  strength: { name: 'Strength of Vayu', text: 'Your hits do 10% more damage.' },
  life: { name: 'Patience of Prithvi', text: 'You start with 15 more health.' },
  focus: { name: 'Focus of the Bird\'s Eye', text: 'Your special move charges 30% faster.' },
};
export function boostsFrom(blessings = []) {
  const count = (name) => blessings.filter((b) => b === name).length;
  return { power: 1 + 0.1 * count('strength'), health: 15 * count('life'), energy: 1 + 0.3 * count('focus') };
}

const KEY = 'dharmayudh-story';
export function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved && saved.hero && CHAPTERS[saved.chapter] && Array.isArray(saved.blessings) ? saved : null;
  } catch { return null; }
}
export const saveProgress = (progress) => localStorage.setItem(KEY, JSON.stringify(progress));
export const clearProgress = () => localStorage.removeItem(KEY);
