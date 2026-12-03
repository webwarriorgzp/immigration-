// "1962: मुक़दमा": the FilmDef. Captions: Mukta ExtraBold (open licence, Devanagari), two to three words at a time,
// lower third. Chosen by eye for v1 (the yours pile, PILES.md); the timing gets matched to the reference once measured.
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

export const mukadma: FilmDef = {
  id: 'Mukadma',
  duration: DURATION,
  words: words as Word[],
  voice: 'mukadma/voice.wav',
  captions: { words: 3, minHold: 0.7, y: 0.76, lead: 0.08, font: 'Mukta', weight: 800, size: 84, color: '#FFF8EC', stroke: 7, strokeColor: '#0A0706', shadow: '0px 5px 10px rgba(0,0,0,0.6)' },
  create: (canvas, o) => Film.create(canvas, o),
};
