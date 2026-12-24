// The carols and most effects come from Christmas Eve by the Fire. This adds the noises of the yard.
import { Sound } from '../../christmas-eve/js/sound.js';
export class YardSound extends Sound {
  sample(k, ...a) { if (this.ac) super.sample(k, ...a); }
  chime(...a) { if (this.ac) super.chime(...a); }
  play(...a) { if (this.ac) super.play(...a); }
  join(n) { this.chime(3 + n % 6, .35); this.chime(5 + n % 6, .3, .12); }
  land(pan) { this.tone('sine', 130, 50, .3, .003, .16, 0, pan); this.hiss('lowpass', 1200, 200, .6, .2, .004, .15, 0, pan); }
  crunchStep(pan) { this.hiss('bandpass', 2300 + Math.random() * 900, 1300, .9, .022, .006, .05, 0, pan); }
  throw(pan) { this.hiss('bandpass', 700, 1900, 1.1, .08, .02, .12, 0, pan); }
  hit(pan) { this.hiss('lowpass', 2600, 300, .7, .30, .002, .12, 0, pan); this.tone('sine', 240, 90, .22, .002, .09, 0, pan); }
  log(big) { this.thump(big ? 1 : .5, -.4); this.whoosh(); this.chime(4, .3, .1, -.3); if (big) this.sweep(8, .2); }
  star(big) { for (let i = 0; i < (big ? 7 : 3); i++) this.chime(6 + i, .34, i * .06); }
  fall(pan) { this.tone('sine', 1900, 700, .025, .3, 1.5, 0, pan); }
  yip() { this.tone('triangle', 620, 1150, .12, .01, .09); this.tone('triangle', 700, 1250, .12, .01, .10, .16); }
  laugh(pan) { for (let i = 0; i < 4; i++) this.tone('triangle', 240 - i * 12, 170 - i * 8, .15, .01, .14, i * .18, pan); }
  shutter() { this.hiss('highpass', 3500, 2500, .7, .3, .001, .03); this.hiss('highpass', 3000, 2000, .7, .25, .001, .05, .09); this.sweep(12, .24); }
}
