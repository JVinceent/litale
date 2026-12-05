/**
 * The Storyteller's Campfire: ported from the approved static prototype.
 * Both scenes stay mounted; AmbientScenery crossfades them and pauses the hidden one.
 * Ids are prefixed `campfire-` so they never clash with another scenery.
 * Styles and keyframes: src/index.css, "Ambient scenery" (.scenery-campfire).
 */

function Defs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', overflow: 'hidden' }}>
      <defs>
        <radialGradient id="campfire-firefly">
          <stop stopColor="#FCE89B" stopOpacity="0.7" />
          <stop offset="1" stopColor="#FCE89B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="campfire-firelight">
          <stop stopColor="#FCE89B" stopOpacity="0.8" />
          <stop offset="1" stopColor="#FCE89B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="campfire-mist">
          <stop stopColor="#FFFDF8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFFDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="campfire-nightmist">
          <stop stopColor="#799C9D" stopOpacity="0.19" />
          <stop offset="1" stopColor="#799C9D" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="campfire-trail" gradientUnits="userSpaceOnUse" x1="-125" y1="-65" x2="0" y2="0">
          <stop stopColor="#FCE89B" stopOpacity="0" />
          <stop offset="1" stopColor="#FFFDF8" stopOpacity=".9" />
        </linearGradient>
        <g id="campfire-meteor">
          <path d="M-125 -65 L0 0" fill="none" stroke="url(#campfire-trail)" strokeWidth="4" strokeLinecap="round" />
          <circle cx="0" cy="0" r="12" fill="url(#campfire-firefly)" />
          <circle cx="0" cy="0" r="3" fill="#FFFDF8" />
        </g>
        <g id="campfire-fly">
          <circle cx="0" cy="0" r="18" fill="url(#campfire-firefly)" />
          <circle cx="0" cy="0" r="2.5" fill="#FCE89B" />
        </g>
        <g id="campfire-fern">
          <path d="M0 0 Q-25 -26 -30 -70 Q-4 -60 0 0 M0 0 Q2 -70 25 -85 Q42 -45 0 0 M0 0 Q32 -48 65 -37 Q40 -8 0 0" fill="currentColor" />
        </g>
        <g id="campfire-leaf">
          <path d="M0 0 Q10 -18 24 -8 Q18 10 0 0" fill="currentColor" />
        </g>
        <g id="campfire-flower">
          <path d="M0 0 Q-3 18 0 34" fill="none" stroke="var(--stem,#649968)" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="0" cy="-6" rx="5" ry="8" fill="currentColor" transform="rotate(0)" />
          <ellipse cx="0" cy="-6" rx="5" ry="8" fill="currentColor" transform="rotate(72)" />
          <ellipse cx="0" cy="-6" rx="5" ry="8" fill="currentColor" transform="rotate(144)" />
          <ellipse cx="0" cy="-6" rx="5" ry="8" fill="currentColor" transform="rotate(216)" />
          <ellipse cx="0" cy="-6" rx="5" ry="8" fill="currentColor" transform="rotate(288)" />
          <circle cx="0" cy="0" r="4" fill="#FCE89B" />
        </g>
      </defs>
    </svg>
  );
}

function DayScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="campfire-dsky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.00" stopColor="#DCEFF7" />
          <stop offset="0.50" stopColor="#EAF6EE" />
          <stop offset="1.00" stopColor="#B7D8D6" />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#campfire-dsky)" />
      <ellipse cx="720" cy="80" rx="290" ry="240" fill="url(#campfire-mist)" />
      <path d="M19 563.3383919474774 L22 80 L35 80 L38 563.3383919474774Z" fill="#A4C6BE" opacity=".48" />
      <g transform="translate(25 563.3383919474774) scale(1.0515094531387503)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9ABBB4" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9ABBB4" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#9FC9B7" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#B4D9C5" />
        </g>
      </g>
      <path d="M81 590.827589894115 L84 80 L97 80 L100 590.827589894115Z" fill="#A4C6BE" opacity=".48" />
      <path d="M143 562.1845795354872 L146 80 L159 80 L162 562.1845795354872Z" fill="#A4C6BE" opacity=".48" />
      <g transform="translate(149 562.1845795354872) scale(0.8839707340067944)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9ABBB4" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9ABBB4" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#9FC9B7" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#B4D9C5" />
        </g>
      </g>
      <path d="M205 597.0721456669561 L208 80 L221 80 L224 597.0721456669561Z" fill="#A4C6BE" opacity=".48" />
      <path d="M267 609.8361367738233 L270 80 L283 80 L286 609.8361367738233Z" fill="#A4C6BE" opacity=".48" />
      <g transform="translate(273 609.8361367738233) scale(1.078686872910269)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9ABBB4" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9ABBB4" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#9FC9B7" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#B4D9C5" />
        </g>
      </g>
      <path d="M329 606.1377294686442 L332 80 L345 80 L348 606.1377294686442Z" fill="#A4C6BE" opacity=".48" />
      <path d="M391 607.5718170711033 L394 80 L407 80 L410 607.5718170711033Z" fill="#A4C6BE" opacity=".20" />
      <path d="M453 571.7953855557549 L456 80 L469 80 L472 571.7953855557549Z" fill="#A4C6BE" opacity=".20" />
      <path d="M515 562.7515580513091 L518 80 L531 80 L534 562.7515580513091Z" fill="#A4C6BE" opacity=".20" />
      <path d="M577 586.4758382797555 L580 80 L593 80 L596 586.4758382797555Z" fill="#A4C6BE" opacity=".20" />
      <path d="M639 602.9624647223955 L642 80 L655 80 L658 602.9624647223955Z" fill="#A4C6BE" opacity=".20" />
      <path d="M701 569.7157262847217 L704 80 L717 80 L720 569.7157262847217Z" fill="#A4C6BE" opacity=".20" />
      <path d="M763 623.5938643658433 L766 80 L779 80 L782 623.5938643658433Z" fill="#A4C6BE" opacity=".20" />
      <path d="M825 611.3595130767235 L828 80 L841 80 L844 611.3595130767235Z" fill="#A4C6BE" opacity=".20" />
      <path d="M887 590.9511282640713 L890 80 L903 80 L906 590.9511282640713Z" fill="#A4C6BE" opacity=".20" />
      <path d="M949 578.8276200464111 L952 80 L965 80 L968 578.8276200464111Z" fill="#A4C6BE" opacity=".20" />
      <path d="M1011 575.448531211407 L1014 80 L1027 80 L1030 575.448531211407Z" fill="#A4C6BE" opacity=".20" />
      <path d="M1073 616.3532366986249 L1076 80 L1089 80 L1092 616.3532366986249Z" fill="#A4C6BE" opacity=".20" />
      <path d="M1135 595.4196351142966 L1138 80 L1151 80 L1154 595.4196351142966Z" fill="#A4C6BE" opacity=".48" />
      <g transform="translate(1141 595.4196351142966) scale(0.7648435809364659)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9ABBB4" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9ABBB4" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#9FC9B7" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#B4D9C5" />
        </g>
      </g>
      <path d="M1197 604.7603633688325 L1200 80 L1213 80 L1216 604.7603633688325Z" fill="#A4C6BE" opacity=".48" />
      <path d="M1259 584.5552247490577 L1262 80 L1275 80 L1278 584.5552247490577Z" fill="#A4C6BE" opacity=".48" />
      <g transform="translate(1265 584.5552247490577) scale(0.9892639959944877)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9ABBB4" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9ABBB4" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#9FC9B7" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#B4D9C5" />
        </g>
      </g>
      <path d="M1321 596.000247141804 L1324 80 L1337 80 L1340 596.000247141804Z" fill="#A4C6BE" opacity=".48" />
      <path d="M1383 563.1513560547012 L1386 80 L1399 80 L1402 563.1513560547012Z" fill="#A4C6BE" opacity=".48" />
      <g transform="translate(1389 563.1513560547012) scale(1.0538152492160315)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9ABBB4" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9ABBB4" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#9FC9B7" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#B4D9C5" />
        </g>
      </g>
      <path d="M1445 607.5102753242317 L1448 80 L1461 80 L1464 607.5102753242317Z" fill="#A4C6BE" opacity=".48" />
      <ellipse cx="720" cy="425" rx="680" ry="330" fill="url(#campfire-mist)" opacity=".85" />
      <path d="M0 555 Q250 490 480 585 T960 570 T1440 535 V900 H0Z" fill="#B7D8BD" />
      <path d="M0 640 Q250 595 490 670 T960 654 T1440 610 V900 H0Z" fill="#9ED49B" />
      <path d="M0 785 Q320 690 690 760 T1440 720 V900 H0Z" fill="#7DBB77" />
      <g transform="translate(65 690) scale(1.5)" opacity="1">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9F8468" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9F8468" strokeWidth="20" strokeLinecap="round" />
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#52895C" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#78AA6C" />
        </g>
      </g>
      <g transform="translate(235 620) scale(1.05)" opacity="1">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9F8468" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9F8468" strokeWidth="20" strokeLinecap="round" />
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#52895C" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#78AA6C" />
        </g>
      </g>
      <g transform="translate(1370 680) scale(1.5)" opacity="1">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9F8468" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9F8468" strokeWidth="20" strokeLinecap="round" />
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#52895C" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#78AA6C" />
        </g>
      </g>
      <g transform="translate(1190 610) scale(1.0)" opacity="1">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#9F8468" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#9F8468" strokeWidth="20" strokeLinecap="round" />
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#52895C" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#78AA6C" />
        </g>
      </g>
      <g className="animated beam" opacity=".22">
        <path d="M350 0 H410 L850 760 H650Z" fill="#FFFDF8" />
        <path d="M520 0 H565 L1110 750 H970Z" fill="#FCE89B" />
        <path d="M270 0 H300 L570 730 H480Z" fill="#FFFDF8" />
      </g>
      <g transform="translate(5 510) scale(0.66)">
        <ellipse cx="115" cy="165" rx="155" ry="22" fill="#78AC78" opacity=".24" />
        <path d="M0 155 L105 0 L300 50 L335 155 Z" fill="#C8DEC0" />
        <path d="M105 0 L210 155 H0 Z" fill="#FFFDF8" />
        <path d="M105 12 L153 155 H57 Z" fill="#637F70" />
        <path d="M105 12 Q94 100 57 155 H0 Z" fill="#E8E4CB" />
        <path d="M105 12 Q121 106 153 155 H210 Z" fill="#FFFDF8" />
        <path d="M105 0 L300 50 L335 155" fill="none" stroke="#AABFA7" strokeWidth="3" />
        <path d="M84 -25 L119 20 M124 -26 L94 15" fill="none" stroke="#907366" strokeWidth="6" strokeLinecap="round" />
        <path d="M230 85 Q245 117 248 151 M278 91 L297 151" fill="none" stroke="#B5C9B0" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(1040 455) scale(1.03)">
        <ellipse cx="115" cy="165" rx="155" ry="22" fill="#78AC78" opacity=".24" />
        <path d="M0 155 L105 0 L300 50 L335 155 Z" fill="#C8DEC0" />
        <path d="M105 0 L210 155 H0 Z" fill="#FFFDF8" />
        <path d="M105 12 L153 155 H57 Z" fill="#637F70" />
        <path d="M105 12 Q94 100 57 155 H0 Z" fill="#E8E4CB" />
        <path d="M105 12 Q121 106 153 155 H210 Z" fill="#FFFDF8" />
        <path d="M105 0 L300 50 L335 155" fill="none" stroke="#AABFA7" strokeWidth="3" />
        <path d="M84 -25 L119 20 M124 -26 L94 15" fill="none" stroke="#907366" strokeWidth="6" strokeLinecap="round" />
        <path d="M230 85 Q245 117 248 151 M278 91 L297 151" fill="none" stroke="#B5C9B0" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(1290 625)">
        <rect width="45" height="39" rx="3" fill="#907366" />
        <path d="M3 3L42 36M42 3L3 36" stroke="#C3A17D" strokeWidth="3" />
        <rect x="-3" y="-4" width="51" height="8" rx="2" fill="#A98A6B" />
      </g>
      <g transform="translate(1000 650)">
        <path d="M0 5 Q-7 -18 14 -19 Q35 -18 28 5" fill="none" stroke="#907366" strokeWidth="3" />
        <path d="M-2 5H30L27 28H2Z" fill="#536D67" />
        <path d="M30 10L40 1L43 4L32 19Z" fill="#536D67" />
        <ellipse cx="14" cy="5" rx="17" ry="4" fill="#A9BBA8" />
      </g>
      <ellipse cx="340" cy="760" rx="140" ry="50" fill="url(#campfire-firelight)" opacity="0.28" />
      <g transform="translate(185 819) rotate(-10) scale(1.12)">
        <rect x="-75" y="-15" width="150" height="30" rx="15" fill="#A48265" />
        <ellipse cx="-60" cy="0" rx="15" ry="15" fill="#B99170" />
        <ellipse cx="-60" cy="0" rx="9" ry="9" fill="none" stroke="#8A654F" strokeWidth="2" />
        <path d="M-34 -8 Q0 -13 45 -8 M-22 7 Q15 3 56 8" fill="none" stroke="#654F3D" strokeWidth="2" strokeLinecap="round" />
      </g>
      <ellipse cx="187" cy="803" rx="62" ry="9" fill="#77A85E" transform="rotate(-10 187 803)" />
      <ellipse cx="348" cy="775" rx="94" ry="27" fill="#7A9D69" opacity=".45" />
      <ellipse cx="434.0" cy="773.0" rx="19" ry="10" fill="#8D9685" />
      <ellipse cx="420.3" cy="787.1" rx="16" ry="10" fill="#8D9685" />
      <ellipse cx="383.7" cy="796.7" rx="19" ry="11" fill="#8D9685" />
      <ellipse cx="335.8" cy="798.7" rx="12" ry="11" fill="#9A9D88" />
      <ellipse cx="291.7" cy="792.6" rx="14" ry="7" fill="#8D9685" />
      <ellipse cx="265.5" cy="780.3" rx="20" ry="7" fill="#8D9685" />
      <ellipse cx="265.5" cy="765.7" rx="18" ry="10" fill="#9A9D88" />
      <ellipse cx="291.7" cy="753.4" rx="19" ry="8" fill="#9A9D88" />
      <ellipse cx="335.8" cy="747.3" rx="19" ry="10" fill="#8D9685" />
      <ellipse cx="383.7" cy="749.3" rx="20" ry="9" fill="#8D9685" />
      <ellipse cx="420.3" cy="758.9" rx="18" ry="9" fill="#8D9685" />
      <g transform="translate(348 765) rotate(-22) scale(0.8)">
        <rect x="-75" y="-15" width="150" height="30" rx="15" fill="#A48265" />
        <ellipse cx="-60" cy="0" rx="15" ry="15" fill="#B99170" />
        <ellipse cx="-60" cy="0" rx="9" ry="9" fill="none" stroke="#8A654F" strokeWidth="2" />
        <path d="M-34 -8 Q0 -13 45 -8 M-22 7 Q15 3 56 8" fill="none" stroke="#654F3D" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(348 765) rotate(22) scale(0.8)">
        <rect x="-75" y="-15" width="150" height="30" rx="15" fill="#A48265" />
        <ellipse cx="-60" cy="0" rx="15" ry="15" fill="#B99170" />
        <ellipse cx="-60" cy="0" rx="9" ry="9" fill="none" stroke="#8A654F" strokeWidth="2" />
        <path d="M-34 -8 Q0 -13 45 -8 M-22 7 Q15 3 56 8" fill="none" stroke="#654F3D" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(348 764)">
        <ellipse cx="0" cy="-35" rx="105" ry="110" fill="url(#campfire-firelight)" className="animated glow" />
        <g className="animated flame">
          <path d="M0 0 C-49 -8 -57 -47 -29 -80 Q-36 -35 -10 -56 Q-14 -92 5 -123 Q8 -82 29 -65 Q38 -88 44 -96 C65 -45 56 -6 0 0Z" fill="#DF7B60" />
          <path d="M0 -3 C-31 -8 -37 -40 -15 -66 Q-12 -48 -4 -53 Q-1 -78 9 -94 Q10 -68 27 -47 C43 -18 22 -4 0 -3Z" fill="#F2B3AD" />
        </g>
        <g className="animated inner">
          <path d="M0 -4 C-24 -12 -23 -37 -5 -59 Q-4 -43 4 -39 Q11 -55 14 -67 C35 -29 23 -9 0 -4Z" fill="#FCE89B" />
        </g>
      </g>
      <g transform="translate(337 650)">
        <path d="M0 0 Q-25 -15 -5 -30 T8 -58" fill="none" stroke="#FFFDF8" strokeWidth="10" strokeLinecap="round" className="animated smoke" style={{ '--t': '10s', '--d': '-0s' }} />
      </g>
      <g transform="translate(348 642)">
        <path d="M0 0 Q-25 -15 -5 -30 T8 -58" fill="none" stroke="#FFFDF8" strokeWidth="10" strokeLinecap="round" className="animated smoke" style={{ '--t': '12s', '--d': '-4s' }} />
      </g>
      <g transform="translate(359 634)">
        <path d="M0 0 Q-25 -15 -5 -30 T8 -58" fill="none" stroke="#FFFDF8" strokeWidth="10" strokeLinecap="round" className="animated smoke" style={{ '--t': '14s', '--d': '-8s' }} />
      </g>
      <path d="M0 835 Q40 785 95 835 Q150 803 200 860 Q235 830 270 900 H0Z" fill="#558D54" />
      <path d="M1440 790 Q1380 770 1350 830 Q1280 785 1240 850 Q1160 820 1120 900 H1440Z" fill="#4E8651" />
      <g transform="translate(1310.5 917.4) scale(0.77)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(59.5 858.5) scale(1.16)" color="#7DC77B">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1429.5 927.9) scale(0.66)" color="#7DC77B">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1384.7 917.7) scale(0.90)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(204.5 884.5) scale(1.02)" color="#427D4A">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(49.9 932.1) scale(1.12)" color="#7DC77B">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1351.6 878.3) scale(0.61)" color="#7DC77B">
        <g className="animated sway" style={{ '--d': '-6s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(19.5 845.0) scale(0.91)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-7s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(144.7 900.9) scale(1.05)" color="#7DC77B">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(160.5 845.5) scale(0.98)" color="#427D4A">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1436.0 907.1) scale(1.20)" color="#427D4A">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1334.6 852.6) scale(0.98)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1426.2 890.7) scale(0.76)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(120.4 931.3) scale(0.76)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1267.2 929.1) scale(1.21)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-6s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1261.8 885.5) scale(1.18)" color="#7DC77B">
        <g className="animated sway" style={{ '--d': '-7s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(236.2 858.9) scale(0.87)" color="#7DC77B">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(148.3 906.1) scale(0.51)" color="#7DC77B">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(-10.8 849.1) scale(0.89)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(102.0 888.5) scale(0.99)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(14.9 859.4) scale(1.13)" color="#7DC77B">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(53.7 879.5) scale(0.60)" color="#57965D">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1289.4 814.5) scale(0.36)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1191.2 859.4) scale(0.60)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1184.2 844.9) scale(0.44)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(65.6 819.9) scale(0.54)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1321.4 837.2) scale(0.50)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(162.5 798.6) scale(0.39)" color="#B8D9E6">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1338.0 851.4) scale(0.36)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-6s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(46.6 814.7) scale(0.41)" color="#B8D9E6">
        <g className="animated sway" style={{ '--d': '-7s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1163.6 825.2) scale(0.31)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(78.8 848.3) scale(0.50)" color="#B8D9E6">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(98.7 868.6) scale(0.41)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(168.5 848.3) scale(0.60)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1225.4 870.5) scale(0.42)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1388.4 849.1) scale(0.40)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(94.2 836.1) scale(0.42)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-6s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(34.0 842.6) scale(0.34)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-7s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1315.2 792.4) scale(0.50)" color="#B8D9E6">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1258.1 846.3) scale(0.57)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1332.0 865.6) scale(0.58)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1232.0 825.5) scale(0.64)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(256.1 837.0) scale(0.53)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1248.6 794.8) scale(0.59)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(264.5 847.7) scale(0.60)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-6s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1263.8 870.8) scale(0.38)" color="#B8D9E6">
        <g className="animated sway" style={{ '--d': '-7s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1212.3 829.0) scale(0.46)" color="#B8D9E6">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1335.1 806.0) scale(0.52)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1161.4 859.2) scale(0.59)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(122.1 797.2) scale(0.43)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(86.3 874.9) scale(0.31)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1340.9 838.7) scale(0.63)" color="#B8D9E6">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(154.7 872.0) scale(0.34)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-6s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1246.7 816.4) scale(0.56)" color="#FFFDF8">
        <g className="animated sway" style={{ '--d': '-7s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1202.2 815.1) scale(0.40)" color="#FCE89B">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(263.2 862.0) scale(0.53)" color="#B8D9E6">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(108.9 851.4) scale(0.31)" color="#B8D9E6">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(235.6 427.8) scale(0.89)" opacity="0.55">
        <g className="animated fly" style={{ '--t': '9.53s', '--d': '-0.0s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1172.3 317.4) scale(0.86)" opacity="0.55">
        <g className="animated fly" style={{ '--t': '8.13s', '--d': '-0.65s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1070.4 412.0) scale(0.94)" opacity="0.55">
        <g className="animated fly" style={{ '--t': '9.50s', '--d': '-1.3s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(172.5 340.9) scale(0.57)" opacity="0.55">
        <g className="animated fly" style={{ '--t': '9.64s', '--d': '-1.9500000000000002s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1344.9 637.2) scale(0.54)" opacity="0.55">
        <g className="animated fly" style={{ '--t': '7.38s', '--d': '-2.6s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1337.2 298.0) scale(0.60)" opacity="0.55">
        <g className="animated fly" style={{ '--t': '8.65s', '--d': '-3.25s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1243.4 631.7) scale(1.01)" opacity="0.55">
        <g className="animated fly" style={{ '--t': '8.90s', '--d': '-3.9000000000000004s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1097.2 274.5) scale(0.71)" opacity="0.55">
        <g className="animated fly" style={{ '--t': '8.76s', '--d': '-4.55s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1185.7 270.7) scale(0.84)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '7.77s', '--d': '-5.2s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1193.9 594.5) scale(1.00)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '7.28s', '--d': '-5.8500000000000005s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1085.2 281.8) scale(0.84)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '9.89s', '--d': '-6.5s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1141.5 489.3) scale(0.83)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '7.60s', '--d': '-7.15s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(151.7 513.2) scale(1.05)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '9.69s', '--d': '-7.800000000000001s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(358.9 380.7) scale(0.54)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '8.59s', '--d': '-8.450000000000001s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1095.7 450.6) scale(0.70)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '7.01s', '--d': '-9.1s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1187.6 602.7) scale(0.51)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '7.93s', '--d': '-9.75s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1271.8 329.8) scale(0.97)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '9.12s', '--d': '-10.4s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1266.7 201.1) scale(0.82)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '8.77s', '--d': '-11.05s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1066.3 665.6) scale(0.62)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '9.77s', '--d': '-11.700000000000001s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(289.3 455.2) scale(0.91)" opacity="0.55">
        <g className="animated fly extra" style={{ '--t': '8.85s', '--d': '-12.35s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(994.9 532.6) scale(0.64)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '11.36s', '--d': '-0.0s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1023.2 406.0) scale(0.57)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '13.73s', '--d': '-0.8s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1028.7 487.5) scale(0.62)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '11.29s', '--d': '-1.6s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1156.1 486.4) scale(0.58)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '14.73s', '--d': '-2.4000000000000004s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1138.4 208.2) scale(0.59)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '11.43s', '--d': '-3.2s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1136.1 551.5) scale(0.75)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '15.93s', '--d': '-4.0s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1107.0 253.1) scale(0.51)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '13.72s', '--d': '-4.800000000000001s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(257.2 451.7) scale(0.79)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '18.71s', '--d': '-5.6000000000000005s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(142.0 526.5) scale(0.46)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '18.84s', '--d': '-6.4s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(70.2 341.2) scale(0.54)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '17.33s', '--d': '-7.2s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1082.4 273.7) scale(0.64)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '16.21s', '--d': '-8.0s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(191.5 437.9) scale(0.74)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '12.05s', '--d': '-8.8s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(174.2 236.2) scale(0.74)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '13.39s', '--d': '-9.600000000000001s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1191.5 167.6) scale(0.69)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '12.35s', '--d': '-10.4s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1126.4 398.6) scale(0.64)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '14.92s', '--d': '-11.200000000000001s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1020.8 509.6) scale(0.69)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '11.74s', '--d': '-12.0s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(111.7 431.7) scale(0.45)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '11.32s', '--d': '-12.8s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1104.8 257.9) scale(0.63)" color="#7DC77B">
        <g className="animated leaf extra" style={{ '--t': '11.22s', '--d': '-13.600000000000001s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
    </svg>
  );
}

function NightScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="campfire-nsky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.00" stopColor="#101A26" />
          <stop offset="0.50" stopColor="#192B35" />
          <stop offset="1.00" stopColor="#203D30" />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#campfire-nsky)" />
      <circle cx="985.7" cy="39.7" r="1.6" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-0s' }} />
      <circle cx="503.6" cy="271.3" r="1.1" fill="#FFFDF8" opacity=".4" />
      <circle cx="628.1" cy="177.0" r="1.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="621.5" cy="76.4" r="1.2" fill="#FFFDF8" opacity=".4" />
      <circle cx="891.7" cy="300.0" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="706.9" cy="282.6" r="1.1" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-7s' }} />
      <circle cx="500.7" cy="244.9" r="1.2" fill="#FFFDF8" opacity=".4" />
      <circle cx="848.9" cy="223.9" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="506.6" cy="145.5" r="1.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="1055.4" cy="143.8" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="464.3" cy="287.9" r="1.6" fill="#FFFDF8" opacity=".4" />
      <circle cx="553.5" cy="239.7" r="1.3" fill="#FFFDF8" opacity=".4" />
      <circle cx="703.1" cy="153.7" r="1.1" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-6s' }} />
      <circle cx="615.0" cy="315.3" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="463.7" cy="80.6" r="1.2" fill="#FFFDF8" opacity=".4" />
      <circle cx="631.7" cy="207.0" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="862.7" cy="184.5" r="1.7" fill="#FFFDF8" opacity=".4" />
      <circle cx="1056.5" cy="36.3" r="1.4" fill="#FFFDF8" opacity=".4" />
      <circle cx="753.2" cy="257.3" r="1.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="1041.4" cy="262.6" r="1.2" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-5s' }} />
      <circle cx="418.0" cy="24.9" r="1.4" fill="#FFFDF8" opacity=".4" />
      <circle cx="685.8" cy="45.5" r="1.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="936.1" cy="307.5" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="749.4" cy="59.2" r="1.2" fill="#FFFDF8" opacity=".4" />
      <circle cx="379.1" cy="132.7" r="1.0" fill="#FFFDF8" opacity=".4" />
      <circle cx="979.5" cy="17.6" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="1059.0" cy="243.8" r="1.4" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-4s' }} />
      <circle cx="887.4" cy="275.8" r="1.2" fill="#FFFDF8" opacity=".4" />
      <circle cx="470.3" cy="307.1" r="1.1" fill="#FFFDF8" opacity=".4" />
      <circle cx="534.6" cy="85.4" r="1.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="585.1" cy="24.7" r="1.1" fill="#FFFDF8" opacity=".4" />
      <circle cx="492.7" cy="70.1" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="702.9" cy="129.5" r="1.4" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-3s' }} />
      <circle cx="719.2" cy="79.3" r="1.7" fill="#FFFDF8" opacity=".4" />
      <circle cx="741.3" cy="253.7" r="1.2" fill="#FFFDF8" opacity=".4" />
      <circle cx="979.6" cy="108.7" r="1.7" fill="#FFFDF8" opacity=".4" />
      <circle cx="981.8" cy="190.7" r="1.2" fill="#FFFDF8" opacity=".4" />
      <circle cx="986.1" cy="63.2" r="1.4" fill="#FFFDF8" opacity=".4" />
      <circle cx="765.2" cy="260.2" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="759.4" cy="152.8" r="1.8" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-2s' }} />
      <circle cx="937.2" cy="260.0" r="1.3" fill="#FFFDF8" opacity=".4" />
      <circle cx="1063.0" cy="87.2" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="551.8" cy="127.3" r="1.1" fill="#FFFDF8" opacity=".4" />
      <circle cx="1034.4" cy="23.2" r="1.6" fill="#FFFDF8" opacity=".4" />
      <circle cx="814.2" cy="231.5" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="682.1" cy="217.4" r="1.2" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-1s' }} />
      <circle cx="995.5" cy="308.1" r="1.4" fill="#FFFDF8" opacity=".4" />
      <circle cx="1043.5" cy="206.2" r="0.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="1030.7" cy="276.6" r="1.0" fill="#FFFDF8" opacity=".4" />
      <circle cx="828.9" cy="160.3" r="1.1" fill="#FFFDF8" opacity=".4" />
      <circle cx="481.2" cy="32.2" r="1.0" fill="#FFFDF8" opacity=".4" />
      <circle cx="566.6" cy="211.1" r="1.4" fill="#FFFDF8" opacity=".4" />
      <circle cx="546.7" cy="284.8" r="1.7" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-0s' }} />
      <circle cx="480.7" cy="207.8" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="531.4" cy="264.6" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="524.4" cy="133.0" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="382.6" cy="139.4" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="677.6" cy="203.7" r="1.0" fill="#FFFDF8" opacity=".4" />
      <circle cx="478.5" cy="73.4" r="1.7" fill="#FFFDF8" opacity=".4" />
      <circle cx="647.9" cy="314.9" r="1.6" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-7s' }} />
      <circle cx="697.0" cy="17.8" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="902.1" cy="314.1" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="732.1" cy="86.9" r="1.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="986.8" cy="57.9" r="1.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="486.5" cy="181.4" r="1.0" fill="#FFFDF8" opacity=".4" />
      <circle cx="946.4" cy="39.6" r="1.6" fill="#FFFDF8" opacity=".4" />
      <circle cx="813.1" cy="218.6" r="1.2" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-6s' }} />
      <circle cx="1038.7" cy="37.6" r="1.6" fill="#FFFDF8" opacity=".4" />
      <circle cx="375.1" cy="89.7" r="0.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="991.9" cy="302.6" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="774.9" cy="318.1" r="1.0" fill="#FFFDF8" opacity=".4" />
      <circle cx="897.5" cy="15.2" r="0.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="1022.6" cy="66.1" r="1.3" fill="#FFFDF8" opacity=".4" />
      <circle cx="429.9" cy="216.7" r="1.7" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-5s' }} />
      <circle cx="474.6" cy="306.0" r="1.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="704.2" cy="32.8" r="0.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="739.8" cy="57.5" r="1.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="374.6" cy="199.4" r="1.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="634.4" cy="204.6" r="1.3" fill="#FFFDF8" opacity=".4" />
      <circle cx="447.5" cy="82.0" r="1.2" fill="#FFFDF8" opacity=".4" />
      <circle cx="943.0" cy="272.5" r="1.9" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-4s' }} />
      <circle cx="675.9" cy="148.8" r="1.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="574.1" cy="149.4" r="1.5" fill="#FFFDF8" opacity=".4" />
      <circle cx="698.0" cy="276.9" r="1.8" fill="#FFFDF8" opacity=".4" />
      <circle cx="433.2" cy="180.8" r="1.0" fill="#FFFDF8" opacity=".4" />
      <circle cx="1072.0" cy="102.7" r="2.0" fill="#FFFDF8" opacity=".4" />
      <circle cx="1076.5" cy="81.3" r="1.6" fill="#FFFDF8" opacity=".4" />
      <circle cx="594.3" cy="258.4" r="1.1" fill="#FFFDF8" opacity=".4" className="animated star" style={{ '--d': '-3s' }} />
      <circle cx="452.5" cy="115.3" r="1.4" fill="#FFFDF8" opacity=".4" />
      <circle cx="509.5" cy="181.1" r="1.9" fill="#FFFDF8" opacity=".4" />
      <circle cx="747.5" cy="128.4" r="1.1" fill="#FFFDF8" opacity=".4" />
      <ellipse cx="880" cy="120" rx="108" ry="108" fill="url(#campfire-firelight)" opacity=".13" />
      <path d="M893 75 A49 49 0 1 0 925 144 A41 41 0 0 1 893 75Z" fill="#FCE89B" opacity=".82" />
      <g transform="translate(430 40)">
        <g className="animated meteor" style={{ '--d': '0s', '--calm': '0s' }}>
          <use href="#campfire-meteor" transform="scale(1.8)" />
        </g>
      </g>
      <g transform="translate(680 25)">
        <g className="animated meteor" style={{ '--d': '-5s', '--calm': '-15s' }}>
          <use href="#campfire-meteor" transform="scale(1.8)" />
        </g>
      </g>
      <g transform="translate(940 45)">
        <g className="animated meteor" style={{ '--d': '-10s', '--calm': '-30s' }}>
          <use href="#campfire-meteor" transform="scale(1.8)" />
        </g>
      </g>
      <g transform="translate(25 615.5947050046395) scale(1.0212921883578532)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#38534F" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#38534F" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#29433D" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#345349" />
        </g>
      </g>
      <g transform="translate(149 606.4454931280277) scale(1.2448690348657534)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#38534F" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#38534F" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#29433D" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#345349" />
        </g>
      </g>
      <g transform="translate(273 601.9097532379077) scale(0.8250215267158842)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#38534F" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#38534F" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#29433D" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#345349" />
        </g>
      </g>
      <g transform="translate(1141 580.4944293930371) scale(1.3171003183737988)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#38534F" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#38534F" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#29433D" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#345349" />
        </g>
      </g>
      <g transform="translate(1265 579.9359631572028) scale(1.1958553695605554)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#38534F" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#38534F" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#29433D" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#345349" />
        </g>
      </g>
      <g transform="translate(1389 570.0713756847194) scale(1.0443177161415238)" opacity="0.55">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#38534F" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#38534F" strokeWidth="20" strokeLinecap="round" />
        <g>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#29433D" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#345349" />
        </g>
      </g>
      <ellipse cx="720" cy="425" rx="680" ry="330" fill="url(#campfire-nightmist)" opacity=".85" />
      <path d="M0 555 Q250 490 480 585 T960 570 T1440 535 V900 H0Z" fill="#29493B" />
      <path d="M0 640 Q250 595 490 670 T960 654 T1440 610 V900 H0Z" fill="#294638" />
      <path d="M0 785 Q320 690 690 760 T1440 720 V900 H0Z" fill="#203D30" />
      <g transform="translate(65 690) scale(1.5)" opacity="1">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#544C40" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#544C40" strokeWidth="20" strokeLinecap="round" />
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#19382B" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#284D38" />
        </g>
      </g>
      <g transform="translate(235 620) scale(1.05)" opacity="1">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#544C40" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#544C40" strokeWidth="20" strokeLinecap="round" />
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#19382B" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#284D38" />
        </g>
      </g>
      <g transform="translate(1370 680) scale(1.5)" opacity="1">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#544C40" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#544C40" strokeWidth="20" strokeLinecap="round" />
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#19382B" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#284D38" />
        </g>
      </g>
      <g transform="translate(1190 610) scale(1.0)" opacity="1">
        <path d="M-25 0 Q-8 -165 -22 -420 L18 -420 Q8 -195 35 0 Z" fill="#544C40" />
        <path d="M0 -220 Q-56 -290 -88 -320 M7 -280 Q65 -330 84 -390" fill="none" stroke="#544C40" strokeWidth="20" strokeLinecap="round" />
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <path d="M-140 -365 C-173 -404 -135 -458 -93 -452 C-98 -502 -26 -529 9 -491 C44 -539 112 -515 124 -468 C181 -468 195 -409 153 -383 C176 -339 115 -315 76 -336 C30 -298 -28 -314 -51 -343 C-106 -318 -151 -335 -140 -365Z" fill="#19382B" />
          <path d="M-108 -418 C-122 -458 -59 -482 -28 -454 C9 -497 72 -480 84 -441 C128 -446 145 -410 118 -390 C61 -368 1 -391 -40 -378 C-80 -375 -118 -388 -108 -418Z" fill="#284D38" />
        </g>
      </g>
      <g transform="translate(5 510) scale(0.66)">
        <ellipse cx="115" cy="165" rx="155" ry="22" fill="#152B24" opacity=".24" />
        <path d="M0 155 L105 0 L300 50 L335 155 Z" fill="#665D48" />
        <path d="M105 0 L210 155 H0 Z" fill="#D1B780" />
        <path d="M105 12 L153 155 H57 Z" fill="#D4A75D" />
        <path d="M105 12 Q94 100 57 155 H0 Z" fill="#FCE89B" />
        <path d="M105 12 Q121 106 153 155 H210 Z" fill="#D1B780" />
        <path d="M105 0 L300 50 L335 155" fill="none" stroke="#A89872" strokeWidth="3" />
        <path d="M84 -25 L119 20 M124 -26 L94 15" fill="none" stroke="#907366" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="105" cy="120" rx="85" ry="75" fill="url(#campfire-firelight)" opacity=".32" />
        <path d="M230 85 Q245 117 248 151 M278 91 L297 151" fill="none" stroke="#91866B" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(1040 455) scale(1.03)">
        <ellipse cx="115" cy="165" rx="155" ry="22" fill="#152B24" opacity=".24" />
        <path d="M0 155 L105 0 L300 50 L335 155 Z" fill="#665D48" />
        <path d="M105 0 L210 155 H0 Z" fill="#D1B780" />
        <path d="M105 12 L153 155 H57 Z" fill="#D4A75D" />
        <path d="M105 12 Q94 100 57 155 H0 Z" fill="#FCE89B" />
        <path d="M105 12 Q121 106 153 155 H210 Z" fill="#D1B780" />
        <path d="M105 0 L300 50 L335 155" fill="none" stroke="#A89872" strokeWidth="3" />
        <path d="M84 -25 L119 20 M124 -26 L94 15" fill="none" stroke="#907366" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="105" cy="120" rx="85" ry="75" fill="url(#campfire-firelight)" opacity=".32" />
        <path d="M230 85 Q245 117 248 151 M278 91 L297 151" fill="none" stroke="#91866B" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(1290 625)">
        <rect width="45" height="39" rx="3" fill="#907366" />
        <path d="M3 3L42 36M42 3L3 36" stroke="#C3A17D" strokeWidth="3" />
        <rect x="-3" y="-4" width="51" height="8" rx="2" fill="#A98A6B" />
      </g>
      <g transform="translate(1000 650)">
        <path d="M0 5 Q-7 -18 14 -19 Q35 -18 28 5" fill="none" stroke="#907366" strokeWidth="3" />
        <path d="M-2 5H30L27 28H2Z" fill="#536D67" />
        <path d="M30 10L40 1L43 4L32 19Z" fill="#536D67" />
        <ellipse cx="14" cy="5" rx="17" ry="4" fill="#A9BBA8" />
      </g>
      <ellipse cx="340" cy="760" rx="235" ry="100" fill="url(#campfire-firelight)" opacity="0.8" />
      <g transform="translate(185 819) rotate(-10) scale(1.12)">
        <rect x="-75" y="-15" width="150" height="30" rx="15" fill="#725643" />
        <ellipse cx="-60" cy="0" rx="15" ry="15" fill="#B99170" />
        <ellipse cx="-60" cy="0" rx="9" ry="9" fill="none" stroke="#8A654F" strokeWidth="2" />
        <path d="M-34 -8 Q0 -13 45 -8 M-22 7 Q15 3 56 8" fill="none" stroke="#654F3D" strokeWidth="2" strokeLinecap="round" />
      </g>
      <ellipse cx="187" cy="803" rx="62" ry="9" fill="#54774B" transform="rotate(-10 187 803)" />
      <ellipse cx="348" cy="775" rx="94" ry="27" fill="#172D24" opacity=".45" />
      <ellipse cx="434.0" cy="773.0" rx="14" ry="10" fill="#626D63" />
      <ellipse cx="420.3" cy="787.1" rx="15" ry="9" fill="#737B70" />
      <ellipse cx="383.7" cy="796.7" rx="20" ry="7" fill="#737B70" />
      <ellipse cx="335.8" cy="798.7" rx="13" ry="8" fill="#98977F" />
      <ellipse cx="291.7" cy="792.6" rx="13" ry="10" fill="#626D63" />
      <ellipse cx="265.5" cy="780.3" rx="17" ry="11" fill="#626D63" />
      <ellipse cx="265.5" cy="765.7" rx="13" ry="10" fill="#737B70" />
      <ellipse cx="291.7" cy="753.4" rx="17" ry="9" fill="#737B70" />
      <ellipse cx="335.8" cy="747.3" rx="13" ry="7" fill="#98977F" />
      <ellipse cx="383.7" cy="749.3" rx="14" ry="10" fill="#626D63" />
      <ellipse cx="420.3" cy="758.9" rx="18" ry="7" fill="#626D63" />
      <g transform="translate(348 765) rotate(-22) scale(0.8)">
        <rect x="-75" y="-15" width="150" height="30" rx="15" fill="#725643" />
        <ellipse cx="-60" cy="0" rx="15" ry="15" fill="#B99170" />
        <ellipse cx="-60" cy="0" rx="9" ry="9" fill="none" stroke="#8A654F" strokeWidth="2" />
        <path d="M-34 -8 Q0 -13 45 -8 M-22 7 Q15 3 56 8" fill="none" stroke="#654F3D" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(348 765) rotate(22) scale(0.8)">
        <rect x="-75" y="-15" width="150" height="30" rx="15" fill="#725643" />
        <ellipse cx="-60" cy="0" rx="15" ry="15" fill="#B99170" />
        <ellipse cx="-60" cy="0" rx="9" ry="9" fill="none" stroke="#8A654F" strokeWidth="2" />
        <path d="M-34 -8 Q0 -13 45 -8 M-22 7 Q15 3 56 8" fill="none" stroke="#654F3D" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(348 764)">
        <ellipse cx="0" cy="-35" rx="105" ry="110" fill="url(#campfire-firelight)" className="animated glow" />
        <g className="animated flame">
          <path d="M0 0 C-49 -8 -57 -47 -29 -80 Q-36 -35 -10 -56 Q-14 -92 5 -123 Q8 -82 29 -65 Q38 -88 44 -96 C65 -45 56 -6 0 0Z" fill="#DF7B60" />
          <path d="M0 -3 C-31 -8 -37 -40 -15 -66 Q-12 -48 -4 -53 Q-1 -78 9 -94 Q10 -68 27 -47 C43 -18 22 -4 0 -3Z" fill="#F2B3AD" />
        </g>
        <g className="animated inner">
          <path d="M0 -4 C-24 -12 -23 -37 -5 -59 Q-4 -43 4 -39 Q11 -55 14 -67 C35 -29 23 -9 0 -4Z" fill="#FCE89B" />
        </g>
      </g>
      <g transform="translate(337 650)">
        <path d="M0 0 Q-25 -15 -5 -30 T8 -58" fill="none" stroke="#B9C6BE" strokeWidth="10" strokeLinecap="round" className="animated smoke" style={{ '--t': '10s', '--d': '-0s' }} />
      </g>
      <g transform="translate(348 642)">
        <path d="M0 0 Q-25 -15 -5 -30 T8 -58" fill="none" stroke="#B9C6BE" strokeWidth="10" strokeLinecap="round" className="animated smoke" style={{ '--t': '12s', '--d': '-4s' }} />
      </g>
      <g transform="translate(359 634)">
        <path d="M0 0 Q-25 -15 -5 -30 T8 -58" fill="none" stroke="#B9C6BE" strokeWidth="10" strokeLinecap="round" className="animated smoke" style={{ '--t': '14s', '--d': '-8s' }} />
      </g>
      <g transform="translate(377 661)">
        <circle cx="0" cy="0" r="1.6582188922174148" fill="#FCE89B" className="animated ember extra" style={{ '--t': '9.27s', '--d': '-0.0s' }} />
      </g>
      <g transform="translate(359 655)">
        <circle cx="0" cy="0" r="2.3916685042655303" fill="#FCE89B" className="animated ember extra" style={{ '--t': '6.50s', '--d': '-0.7s' }} />
      </g>
      <g transform="translate(327 698)">
        <circle cx="0" cy="0" r="1.7240972158688364" fill="#FCE89B" className="animated ember extra" style={{ '--t': '7.87s', '--d': '-1.4s' }} />
      </g>
      <g transform="translate(369 688)">
        <circle cx="0" cy="0" r="2.997055544153774" fill="#FCE89B" className="animated ember extra" style={{ '--t': '9.18s', '--d': '-2.0999999999999996s' }} />
      </g>
      <g transform="translate(374 667)">
        <circle cx="0" cy="0" r="2.920855523619143" fill="#FCE89B" className="animated ember extra" style={{ '--t': '6.36s', '--d': '-2.8s' }} />
      </g>
      <g transform="translate(378 643)">
        <circle cx="0" cy="0" r="2.8145826569742534" fill="#FCE89B" className="animated ember extra" style={{ '--t': '6.25s', '--d': '-3.5s' }} />
      </g>
      <g transform="translate(327 643)">
        <circle cx="0" cy="0" r="2.173230332980763" fill="#FCE89B" className="animated ember extra" style={{ '--t': '7.41s', '--d': '-4.199999999999999s' }} />
      </g>
      <g transform="translate(323 656)">
        <circle cx="0" cy="0" r="2.111478647381866" fill="#FCE89B" className="animated ember extra" style={{ '--t': '7.71s', '--d': '-4.8999999999999995s' }} />
      </g>
      <g transform="translate(369 646)">
        <circle cx="0" cy="0" r="2.569311401378656" fill="#FCE89B" className="animated ember extra" style={{ '--t': '8.10s', '--d': '-5.6s' }} />
      </g>
      <g transform="translate(333 678)">
        <circle cx="0" cy="0" r="2.025114464959384" fill="#FCE89B" className="animated ember extra" style={{ '--t': '6.68s', '--d': '-6.3s' }} />
      </g>
      <g transform="translate(370 690)">
        <circle cx="0" cy="0" r="2.409573608538575" fill="#FCE89B" className="animated ember extra" style={{ '--t': '7.23s', '--d': '-7.0s' }} />
      </g>
      <g transform="translate(324 666)">
        <circle cx="0" cy="0" r="1.6535016450456779" fill="#FCE89B" className="animated ember extra" style={{ '--t': '6.91s', '--d': '-7.699999999999999s' }} />
      </g>
      <path d="M0 835 Q40 785 95 835 Q150 803 200 860 Q235 830 270 900 H0Z" fill="#254536" />
      <path d="M1440 790 Q1380 770 1350 830 Q1280 785 1240 850 Q1160 820 1120 900 H1440Z" fill="#19382B" />
      <g transform="translate(1193.2 873.7) scale(1.14)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(63.9 892.5) scale(0.65)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1317.7 882.2) scale(1.13)" color="#254737">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1431.1 859.7) scale(1.10)" color="#254737">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(237.2 845.2) scale(0.61)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(71.2 904.5) scale(0.77)" color="#254737">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(145.3 932.8) scale(1.15)" color="#254737">
        <g className="animated sway" style={{ '--d': '-6s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1296.8 896.2) scale(0.74)" color="#254737">
        <g className="animated sway" style={{ '--d': '-7s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1268.2 915.4) scale(0.46)" color="#254737">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1338.9 893.6) scale(0.89)" color="#355841">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1262.6 879.6) scale(1.18)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(49.5 852.0) scale(0.59)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1413.4 854.3) scale(0.94)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(150.9 854.7) scale(0.78)" color="#355841">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(167.6 916.5) scale(0.51)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-6s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(216.1 857.3) scale(1.23)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-7s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1381.8 881.8) scale(0.75)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(205.4 882.3) scale(0.57)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1320.1 909.4) scale(0.50)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(91.4 915.6) scale(0.68)" color="#355841">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1290.3 931.7) scale(0.82)" color="#47634B">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(1260.0 847.8) scale(0.53)" color="#254737">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-fern" />
        </g>
      </g>
      <g transform="translate(116.5 862.9) scale(0.30)" color="#B1B7A1">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1216.9 811.8) scale(0.41)" color="#B1B7A1">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(226.0 829.4) scale(0.42)" color="#B1B7A1">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1210.5 848.1) scale(0.44)" color="#8CA4B4">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(110.8 869.7) scale(0.47)" color="#B1B7A1">
        <g className="animated sway" style={{ '--d': '-4s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(175.8 874.1) scale(0.42)" color="#B1B7A1">
        <g className="animated sway" style={{ '--d': '-5s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(199.7 868.0) scale(0.35)" color="#8CA4B4">
        <g className="animated sway" style={{ '--d': '-6s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(118.1 807.7) scale(0.34)" color="#8CA4B4">
        <g className="animated sway" style={{ '--d': '-7s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1242.2 801.1) scale(0.63)" color="#B1B7A1">
        <g className="animated sway" style={{ '--d': '-0s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1235.7 797.7) scale(0.37)" color="#B1B7A1">
        <g className="animated sway" style={{ '--d': '-1s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1162.9 807.2) scale(0.52)" color="#8CA4B4">
        <g className="animated sway" style={{ '--d': '-2s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(1289.7 848.1) scale(0.49)" color="#B1B7A1">
        <g className="animated sway" style={{ '--d': '-3s' }}>
          <use href="#campfire-flower" />
        </g>
      </g>
      <g transform="translate(84.4 847.3) scale(0.80)" opacity="1">
        <g className="animated fly" style={{ '--t': '8.30s', '--d': '-0.0s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(977.4 820.7) scale(0.89)" opacity="1">
        <g className="animated fly" style={{ '--t': '6.25s', '--d': '-0.65s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1239.6 735.3) scale(0.83)" opacity="1">
        <g className="animated fly" style={{ '--t': '9.75s', '--d': '-1.3s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(754.5 839.6) scale(0.96)" opacity="1">
        <g className="animated fly" style={{ '--t': '8.15s', '--d': '-1.9500000000000002s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(909.7 855.2) scale(0.76)" opacity="1">
        <g className="animated fly" style={{ '--t': '9.15s', '--d': '-2.6s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1322.4 709.2) scale(0.78)" opacity="1">
        <g className="animated fly" style={{ '--t': '8.39s', '--d': '-3.25s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1231.0 782.8) scale(1.05)" opacity="1">
        <g className="animated fly" style={{ '--t': '6.48s', '--d': '-3.9000000000000004s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1223.3 867.6) scale(0.65)" opacity="1">
        <g className="animated fly" style={{ '--t': '7.06s', '--d': '-4.55s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(338.5 736.3) scale(0.78)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '9.94s', '--d': '-5.2s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(977.1 721.2) scale(0.82)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '8.96s', '--d': '-5.8500000000000005s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(513.1 768.9) scale(0.89)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '9.21s', '--d': '-6.5s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1157.2 822.7) scale(0.68)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '7.21s', '--d': '-7.15s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(623.8 774.0) scale(0.76)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '7.74s', '--d': '-7.800000000000001s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(149.3 765.8) scale(0.63)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '7.47s', '--d': '-8.450000000000001s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(780.6 804.4) scale(1.07)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '9.07s', '--d': '-9.1s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(388.9 755.5) scale(0.94)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '8.86s', '--d': '-9.75s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1147.2 849.3) scale(0.55)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '7.32s', '--d': '-10.4s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(295.4 746.9) scale(0.61)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '6.32s', '--d': '-11.05s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1028.3 739.5) scale(0.74)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '7.24s', '--d': '-11.700000000000001s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1194.9 707.5) scale(1.08)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '7.10s', '--d': '-12.35s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1256.0 750.8) scale(0.53)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '6.37s', '--d': '-13.0s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1183.7 836.1) scale(0.99)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '7.34s', '--d': '-13.65s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(1082.5 855.5) scale(0.95)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '8.04s', '--d': '-14.3s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(607.3 720.9) scale(0.57)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '8.74s', '--d': '-14.950000000000001s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(101.7 851.5) scale(0.70)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '6.99s', '--d': '-15.600000000000001s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(827.2 755.6) scale(0.87)" opacity="1">
        <g className="animated fly extra" style={{ '--t': '6.90s', '--d': '-16.25s' }}>
          <use href="#campfire-fly" />
        </g>
      </g>
      <g transform="translate(77.5 364.6) scale(0.62)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '13.19s', '--d': '-0.0s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(125.0 455.1) scale(0.73)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '12.03s', '--d': '-0.8s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(109.4 388.2) scale(0.65)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '14.23s', '--d': '-1.6s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(11.9 134.6) scale(0.70)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '11.13s', '--d': '-2.4000000000000004s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(166.6 119.5) scale(0.46)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '11.41s', '--d': '-3.2s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(245.9 199.4) scale(0.50)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '17.43s', '--d': '-4.0s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(1020.3 313.8) scale(0.56)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '12.60s', '--d': '-4.800000000000001s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(256.4 513.4) scale(0.59)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '18.73s', '--d': '-5.6000000000000005s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(994.2 217.2) scale(0.45)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '11.67s', '--d': '-6.4s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
      <g transform="translate(17.1 132.4) scale(0.67)" color="#70947B">
        <g className="animated leaf extra" style={{ '--t': '13.44s', '--d': '-7.2s' }}>
          <use href="#campfire-leaf" />
        </g>
      </g>
    </svg>
  );
}

export default function CampfireScenery() {
  return (
    <>
      <Defs />
      <div className="scene day-scene">
        <DayScene />
      </div>
      <div className="scene night-scene">
        <NightScene />
      </div>
    </>
  );
}
