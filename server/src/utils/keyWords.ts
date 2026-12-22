/**
 * Words of the older private keys like "mango-river-lion-42". New keys look like
 * "urumuri-k7m4q2" (see crypto.ts); this list stays so keys given out before still open.
 * 256 short, common, friendly English
 * words (taught early in Rwandan schools), nothing sad or upsetting, no two alike.
 * 256 words x 256 x 256 x 90 numbers = about 1.5 billion keys; the PIN is needed as well,
 * and wrong attempts are limited, so a key cannot be guessed.
 */
export const KEY_WORDS: readonly string[] = [
  // animals
  'ant', 'bee', 'bird', 'cat', 'cow', 'crab', 'deer', 'dog', 'dove', 'duck', 'eagle', 'fish',
  'fox', 'frog', 'goat', 'goose', 'hare', 'hawk', 'hen', 'horse', 'lamb', 'lion', 'llama', 'mole',
  'moose', 'mouse', 'owl', 'panda', 'parrot', 'pig', 'puma', 'rabbit', 'robin', 'seal', 'shark', 'sheep',
  'snail', 'swan', 'tiger', 'toad', 'trout', 'turtle', 'whale', 'wolf', 'zebra', 'otter', 'koala', 'camel',
  'hippo', 'rhino', 'gecko', 'bison', 'crane', 'finch', 'heron', 'lynx', 'okapi', 'raven', 'squid', 'tuna',
  'yak', 'mule', 'pony',
  // fruit and food
  'apple', 'banana', 'mango', 'lemon', 'lime', 'melon', 'peach', 'pear', 'plum', 'grape', 'cherry', 'berry',
  'guava', 'papaya', 'orange', 'kiwi', 'fig', 'olive', 'bean', 'rice', 'corn', 'bread', 'honey',
  'milk', 'tea', 'cocoa', 'sugar', 'salt', 'pepper', 'onion', 'carrot', 'potato', 'tomato', 'maize',
  'cassava', 'avocado', 'ginger', 'butter', 'cheese', 'cake', 'soup', 'nut', 'pea', 'yam', 'squash', 'juice',
  // nature
  'river', 'lake', 'sea', 'ocean', 'wave', 'rain', 'cloud', 'snow', 'wind', 'sun', 'moon', 'star',
  'sky', 'hill', 'valley', 'forest', 'tree', 'leaf', 'flower', 'rose', 'lily', 'grass', 'stone', 'rock',
  'sand', 'beach', 'island', 'field', 'garden', 'meadow', 'spring', 'summer', 'autumn', 'winter', 'dawn', 'light',
  'rainbow', 'comet', 'planet', 'earth', 'ice', 'mist', 'pearl', 'shell', 'coral', 'cedar', 'maple', 'oak',
  'pine', 'palm', 'bamboo', 'fern', 'moss', 'seed', 'root', 'bloom', 'petal', 'canyon', 'delta', 'lagoon',
  // colours
  'red', 'blue', 'green', 'yellow', 'purple', 'pink', 'gold', 'silver', 'amber', 'ivory', 'indigo', 'violet',
  'teal', 'navy', 'brown', 'white',
  // everyday things
  'book', 'pen', 'drum', 'flute', 'guitar', 'piano', 'bell', 'kite', 'ball', 'boat', 'ship', 'train',
  'bus', 'bike', 'car', 'plane', 'rocket', 'lamp', 'candle', 'door', 'window', 'chair', 'table', 'cup',
  'bowl', 'spoon', 'basket', 'hat', 'shoe', 'coat', 'ring', 'crown', 'map', 'clock', 'radio', 'camera',
  'brush', 'paint', 'paper', 'letter', 'card', 'coin', 'gift', 'box', 'bag', 'bottle', 'jar', 'mirror',
  'pillow', 'blanket', 'tent', 'bridge', 'tower', 'castle', 'house', 'village', 'city', 'road', 'path', 'market',
  'school', 'ladder', 'rope', 'wheel', 'anchor', 'compass', 'arrow', 'flag', 'button', 'violin', 'magnet'
];
