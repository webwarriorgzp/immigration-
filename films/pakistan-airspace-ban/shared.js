export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const ramp=(t,a,b)=>clamp((t-a)/(b-a));
export const ease=x=>1-Math.pow(1-clamp(x),3);
export const inOut=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
// fade+rise in at a over d seconds
export function rise(el,t,a,d=.6,dy=40){const p=ease(ramp(t,a,a+d));el.style.opacity=p;el.style.translate=`0 ${(1-p)*dy}px`;}
export function fadeOut(root,t,dur,d=.4){root.style.opacity=1-ramp(t,dur-d,dur);}
export const fontsReady=()=>document.fonts.ready;
