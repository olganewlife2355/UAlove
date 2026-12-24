const h=self.claude?.hot,ids=['year_word','next_word','wish','gender','age','country','region'],$=i=>document.getElementById(i)
addEventListener('input',()=>h?.snapshot(()=>ids.map(i=>[i,$(i).value])))
h?.ready(d=>{if(Array.isArray(d))for(const [i,v] of d){const e=$(i);if(e&&v){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));e.dispatchEvent(new Event('input',{bubbles:true}))}}})
