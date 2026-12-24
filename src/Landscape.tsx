// Original layered skyline, drawn at the banner's natural height.
import {memo} from 'react'
export const Landscape=memo(function Landscape(){
  const buildings=[
    [181,108,28,30],[215,98,13,19],[242,84,31,55],[264,77,13,22],[280,91,18,40],
    [305,72,19,53],[330,50,23,80],[351,82,28,33],[370,59,12,62],[390,92,33,40],[418,72,15,65],
    [444,90,9,20],[460,79,15,25],[493,74,32,47],[509,52,17,66],[540,61,19,46],[560,78,21,40],[593,61,34,50]
  ]
  return <svg className="landscape" viewBox="0 0 620 160" fill="none" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x2="1" y2=".3"><stop stopColor="#f2f1ff"/><stop offset="1" stopColor="#dadcff"/></linearGradient>
      <linearGradient id="fade"><stop stopColor="white" stopOpacity="0"/><stop offset=".45" stopColor="white"/></linearGradient>
      <linearGradient id="glass" x2=".8" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#b1b5ff"/></linearGradient>
      <linearGradient id="shade" x2="0" y2="1"><stop stopColor="#9694f3"/><stop offset="1" stopColor="#d2d5ff"/></linearGradient>
      <linearGradient id="near" x2=".9" y2=".22"><stop stopColor="#e6e6ff"/><stop offset="1" stopColor="#9692f4"/></linearGradient>
      <linearGradient id="front" x2=".9" y2="0"><stop stopColor="#d9d9ff"/><stop offset="1" stopColor="#7772df"/></linearGradient>
      <linearGradient id="sun" x2="0" y2="1"><stop stopColor="#fffef5"/><stop offset="1" stopColor="#ffffff" stopOpacity=".1"/></linearGradient>
      <mask id="edge"><path fill="url(#fade)" d="M0 0h620v160H0z"/></mask>
      <pattern id="stripes" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0h4" stroke="#fff" strokeWidth="1.5"/></pattern>
    </defs>
    <g mask="url(#edge)">
      <path fill="url(#sky)" d="M0 0h620v160H0z"/>
      <circle cx="406" cy="67" r="45" fill="url(#sun)" opacity=".98"/>
      <path d="M125 70q11-7 29-8c14-17 39-20 49-13 24-21 44-27 68-14 10 0 21 1 30 6q-36-4-61 6t-55 12zM473 34q19-4 28-10c9-5 20-6 30-4 13-11 40-17 52-9q25 1 36 6z" fill="#fff" opacity=".44"/>
      <path d="M20 136Q120 79 231 88C308 95 313 105 381 91C413 86 441 50 497 65Q530 72 557 58T624 40V160H20Z" fill="#c7cafa"/>
      <path d="M30 132Q112 96 202 104C314 121 309 71 392 93S500 105 536 86T630 66V160H30Z" fill="#b7bafa"/>
      {buildings.map(([x,y,w,h],i)=><g transform={'translate('+x+','+y+')'} key={x} opacity={i%3===0?.45:.72}>
        <rect width={w} height={h+20} fill="url(#shade)"/><rect width={w*.33} height={h+20} fill="#e4e5ff"/>
        <rect x={w*.38} width={w*.6} height={h} fill="url(#stripes)" opacity=".35"/>
      </g>)}
      <g transform="translate(388 32)">
        <path d="M0 83L4 9L20 0L21 83Z" fill="url(#glass)"/><path d="M20 0L29 9L33 83H21Z" fill="url(#shade)"/>
        {[5,9,13,17].map(x=><path key={x} d={'M'+x+' '+(13-.56*x)+'l-2 77'} stroke="#fff" opacity=".55"/>)}
      </g>
      <path d="M254 138C341 109 329 110 393 112Q440 114 515 96L620 74V160H254Z" fill="url(#near)"/>
      {[[306,64,.69],[507,61,.81],[563,38,1.19]].map(([x,y,s])=><g key={x} transform={'translate('+x+' '+y+') scale('+s+')'}>
        <path d="M-1 0L-3 78H3L1 0Z" fill="#fafaff"/><path d="M0 0L1 0L3 78H0Z" fill="#aaa8f3"/>
        {[-10,110,230].map(a=><g key={a} transform={'rotate('+(a+(x===507?40:0))+')'}><path d="M0 1L6 -3Q13 -4 43 -1Q13 1 8 1Z" fill="white"/><path d="M0 1L43 -1L8 2Z" fill="#aaa6f3"/></g>)}
        <circle r="3.3" fill="#8c89e3"/><circle r="2.1" cx="-.8" cy="-.7" fill="white"/>
      </g>)}
      <g transform="translate(423 80)">
        <path d="M0 43V12Q0 0 28 0T56 12V43Z" fill="url(#glass)"/>
        <ellipse cx="28" cy="11" rx="28" ry="7" fill="#f7f7ff"/>
        <path d="M0 13Q24 25 56 13V44H0Z" fill="#a7a6f4"/>
        <path d="M0 13Q13 19 36 18V44H0Z" fill="url(#glass)"/>
        <path d="M2 26Q27 36 55 26M4 16V39M10 17V41M4 22h6m-6 6h6m-6 6h6" stroke="#fff" opacity=".75"/>
      </g>
      <path d="M0 160Q210 86 360 117T613 93L620 160Z" fill="url(#near)"/>
      <path d="M169 160Q254 118 334 132C472 156 498 88 620 94V160Z" fill="url(#front)"/>
      <path d="M285 160C330 148 383 148 447 131S535 122 620 101V160Z" fill="#bbb8ff"/>
      <path d="M355 160Q442 124 620 119V160Z" fill="url(#front)"/>
      <path d="M434 160Q459 133 620 143V160Z" fill="#716bd1" opacity=".7"/>
      <path d="M162 159Q253 117 340 132C466 151 526 76 619 91M241 159Q293 142 365 143T534 119L620 100" stroke="#fff" opacity=".72"/>
      {[[311,30,1],[329,24,.63],[293,37,.55],[461,36,.7]].map(([x,y,s])=><path key={x} d="M0 0q5-1 8 3 2-4 7-5" transform={'translate('+x+' '+y+') scale('+s+')'} stroke="#8884de" strokeWidth="1.5" strokeLinecap="round"/>)}
    </g>
  </svg>
})
