import { Scene } from 'phaser';

/** No external assets to load — monsters are drawn procedurally — so Boot just
 *  hands straight off to the main Brawl scene. */
export class Boot extends Scene {
  constructor() {
    super('Boot');
  }

  create() {
    this.scene.start('Preloader');
  }
}
