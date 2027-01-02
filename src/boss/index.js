// Les boss disponibles. Chaque ville place ceux qu'elle veut dans ville.json (« boss »).
import { Fumigateur } from './fumigateur.js';
import { Grillator } from './grillator.js';
import { Tisseuse } from './tisseuse.js';

export const BOSS = { fumigateur: Fumigateur, grillator: Grillator, tisseuse: Tisseuse };
