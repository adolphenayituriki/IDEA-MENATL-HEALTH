const adjectives = ['Quiet', 'Brave', 'Gentle', 'Bright', 'Calm', 'Kind', 'Steady', 'Hopeful'];
const rwAdjectives = ['Umutuzo', 'Ubutwari', 'Ururembo', 'Umucyo', 'Ubugwaneza', 'Ubutwari', 'Icyizere'];
const animals = ['Hill', 'Star', 'River', 'Tree', 'Moon', 'Bird', 'Flower', 'Lake'];

export function generateAlias(language: 'en' | 'rw' = 'en'): string {
  if (language === 'rw') {
    return `${rwAdjectives[Math.floor(Math.random() * rwAdjectives.length)]} ${Math.floor(10 + Math.random() * 90)}`;
  }
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]} ${animals[Math.floor(Math.random() * animals.length)]}`;
}
