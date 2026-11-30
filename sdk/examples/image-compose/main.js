import {image} from "kmedia";
// Four original pixels, scrambled in reverse order: yellow, blue, green, red.
// Self-authored lossless PNG; not downloaded from any comic source.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGP4/5+BgeE/CAEZACjlBPyfPbSWAAAAAElFTkSuQmCC";
const book = {id:"tiles",title:"Bốn ô màu",author:"KMedia examples"};
export async function popular() { return {items:[book]}; }
export const latest = popular;
export const search = popular;
export async function details() { return book; }
export async function chapters() { return [{id:"1",title:"Ghép bốn mảnh"}]; }
export async function chapter() {
  const src = Uint8Array.from(atob(PNG), c => c.charCodeAt(0));
  const parts = [[1,1,0,0],[0,1,1,0],[1,0,0,1],[0,0,1,1]].map(([sx,sy,dx,dy]) =>
    ({src,sx,sy,sw:1,sh:1,dx:dx*128,dy:dy*128,dw:128,dh:128,rotate:0}));
  const result = await image.compose({width:256,height:256,format:"webp",parts});
  return {images:[result]};
}
