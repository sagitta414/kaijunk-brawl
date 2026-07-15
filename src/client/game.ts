import * as Phaser from 'phaser';
import { AUTO, Game } from 'phaser';
import { Boot } from './scenes/Boot';
import { Preloader } from './scenes/Preloader';
import { Brawl } from './scenes/Brawl';
import { Build } from './scenes/Build';
import { Vote } from './scenes/Vote';
import { Hall } from './scenes/Hall';
import { DESIGN_W, DESIGN_H, C } from './ui';

const config: Phaser.Types.Core.GameConfig = {
  type: AUTO,
  parent: 'game-container',
  backgroundColor: C.bg,
  pixelArt: true,
  scale: {
    // Fixed portrait design, letterboxed to fit any device / web-view.
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: DESIGN_W,
    height: DESIGN_H,
  },
  scene: [Boot, Preloader, Brawl, Build, Vote, Hall],
};

const StartGame = (parent: string) => new Game({ ...config, parent });

document.addEventListener('DOMContentLoaded', () => {
  StartGame('game-container');
});
