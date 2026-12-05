/**
 * The Magical Waterfall: ported from the approved static prototype.
 * Both scenes stay mounted; AmbientScenery crossfades them and pauses the hidden one.
 * Ids are prefixed `waterfall-` so they never clash with another scenery.
 * Styles and keyframes: src/index.css, "Ambient scenery" (.scenery-waterfall).
 */

function Defs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', overflow: 'hidden' }}>
      <defs>
        <linearGradient id="waterfall-skyD" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.0" stopColor="#FAE89D" />
          <stop offset="0.5" stopColor="#F2B3AD" />
          <stop offset="1.0" stopColor="#B7D8D6" />
        </linearGradient>
        <linearGradient id="waterfall-skyN" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.0" stopColor="#121424" />
          <stop offset="0.5" stopColor="#1D1C35" />
          <stop offset="1.0" stopColor="#2D2342" />
        </linearGradient>
        <linearGradient id="waterfall-riverD" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.0" stopColor="#B7D8D6" />
          <stop offset="0.5" stopColor="#78C5BA" />
          <stop offset="1.0" stopColor="#3B968E" />
        </linearGradient>
        <linearGradient id="waterfall-riverN" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.0" stopColor="#253952" />
          <stop offset="0.5" stopColor="#244B6E" />
          <stop offset="1.0" stopColor="#3B968E" />
        </linearGradient>
        <linearGradient id="waterfall-fallD" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.0" stopColor="#90CBE3" />
          <stop offset="0.5" stopColor="#EAF6EE" />
          <stop offset="1.0" stopColor="#B7D8D6" />
        </linearGradient>
        <linearGradient id="waterfall-fallN" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.0" stopColor="#244B6E" />
          <stop offset="0.5" stopColor="#5299B0" />
          <stop offset="1.0" stopColor="#73C8C1" />
        </linearGradient>
        <radialGradient id="waterfall-gold">
          <stop stopColor="#FAE89D" stopOpacity=".75" />
          <stop offset="1" stopColor="#FAE89D" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="waterfall-mistGlow">
          <stop stopColor="#EFF7EC" stopOpacity=".55" />
          <stop offset="1" stopColor="#EFF7EC" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="waterfall-meteorTrail" gradientUnits="userSpaceOnUse" x1="-130" y1="-60" x2="0" y2="0">
          <stop stopColor="#FAE89D" stopOpacity="0" />
          <stop offset="1" stopColor="#FFFDF8" stopOpacity=".95" />
        </linearGradient>
        <g id="waterfall-meteorShape">
          <path d="M-130-60L0 0" stroke="url(#waterfall-meteorTrail)" strokeWidth="4" strokeLinecap="round" />
          <circle r="13" fill="url(#waterfall-gold)" />
          <circle r="3" fill="#FAE89D" />
        </g>
        <symbol id="waterfall-spark" viewBox="-12 -12 24 24">
          <path d="M0-12Q2-2 12 0Q2 2 0 12Q-2 2-12 0Q-2-2 0-12Z" fill="currentColor" />
        </symbol>
        <symbol id="waterfall-bloomA" viewBox="-26 -26 52 52">
          <g fill="currentColor">
            <ellipse id="waterfall-flPetal" cy="-12" rx="9" ry="12" />
            <use href="#waterfall-flPetal" transform="rotate(72)" />
            <use href="#waterfall-flPetal" transform="rotate(144)" />
            <use href="#waterfall-flPetal" transform="rotate(216)" />
            <use href="#waterfall-flPetal" transform="rotate(288)" />
          </g>
          <circle r="5" fill="#DF7B60" />
        </symbol>
        <g id="waterfall-crown">
          <path d="M-139 16C-172-8-162-51-124-65C-139-111-79-141-38-113C-7-153 53-150 82-113C128-136 179-101 163-62C203-32 182 14 140 21C117 58 58 59 25 33C-15 63-74 55-96 32Q-125 41-139 16Z" fill="currentColor" />
        </g>
        <g id="waterfall-fern">
          <path d="M0 0Q-9-51 27-105" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M0.0 -12Q-32.0 -17 -37.0 -34Q-8.0 -38 0.0 -12Z" fill="currentColor" />
          <path d="M0.0 -17Q32.0 -34 36.0 -42Q4.0 -44 0.0 -17Z" fill="currentColor" />
          <path d="M0.52 -24Q-28.48 -29 -33.480000000000004 -46Q-7.48 -50 0.52 -24Z" fill="currentColor" />
          <path d="M0.52 -29Q29.52 -46 33.519999999999996 -54Q4.52 -56 0.52 -29Z" fill="currentColor" />
          <path d="M2.08 -36Q-23.92 -41 -28.92 -58Q-5.92 -62 2.08 -36Z" fill="currentColor" />
          <path d="M2.08 -41Q28.08 -58 32.08 -66Q6.08 -68 2.08 -41Z" fill="currentColor" />
          <path d="M4.68 -48Q-18.32 -53 -23.32 -70Q-3.3200000000000003 -74 4.68 -48Z" fill="currentColor" />
          <path d="M4.68 -53Q27.68 -70 31.68 -78Q8.68 -80 4.68 -53Z" fill="currentColor" />
          <path d="M8.32 -60Q-11.68 -65 -16.68 -82Q0.3200000000000003 -86 8.32 -60Z" fill="currentColor" />
          <path d="M8.32 -65Q28.32 -82 32.32 -90Q12.32 -92 8.32 -65Z" fill="currentColor" />
          <path d="M13.0 -72Q-4.0 -77 -9.0 -94Q5.0 -98 13.0 -72Z" fill="currentColor" />
          <path d="M13.0 -77Q30.0 -94 34.0 -102Q17.0 -104 13.0 -77Z" fill="currentColor" />
          <path d="M18.72 -84Q4.719999999999999 -89 -0.28000000000000114 -106Q10.719999999999999 -110 18.72 -84Z" fill="currentColor" />
          <path d="M18.72 -89Q32.72 -106 36.72 -114Q22.72 -116 18.72 -89Z" fill="currentColor" />
        </g>
        <g id="waterfall-flyShape">
          <circle r="18" fill="url(#waterfall-gold)" />
          <circle r="2.2" fill="#FAE89D" />
        </g>
      </defs>
    </svg>
  );
}

function DayScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
      <path d="M0 0H1440V900H0Z" fill="url(#waterfall-skyD)" />
      <ellipse cx="1030" cy="95" rx="260" ry="230" fill="url(#waterfall-gold)" />
      <ellipse cx="1030" cy="95" rx="39" ry="39" fill="#FFF9E2" opacity=".8" />
      <path d="M990 0H1050L740 720H570Z" fill="#FFFDF8" opacity=".17" />
      <path d="M1100 0H1140L1050 690H920Z" fill="#FFFDF8" opacity=".17" />
      <path d="M0 330Q190 195 410 290T810 315Q1000 215 1440 320V560H0Z" fill="#B7D8D6" />
      <path d="M0 410Q210 255 460 350Q610 405 790 342Q1030 260 1440 415V620H0Z" fill="#9DBDB2" />
      <path d="M0 480Q260 370 460 405Q620 446 700 375Q825 347 950 405Q1170 430 1440 370V900H0Z" fill="#9BC38A" />
      <path d="M640 350C575 420 765 445 692 509C610 581 414 550 367 641C311 751 476 808 0 900H1440V670C1170 641 1125 553 904 518C766 496 869 439 779 390Q742 367 750 350Z" fill="url(#waterfall-riverD)" />
      <path d="M0 835C340 770 370 719 481 686Q710 612 928 660Q1140 710 1440 743V900H0Z" fill="#65B7AA" opacity=".45" />
      <path d="M411 530Q504.5 525 598 530" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '0s' }} />
      <path d="M705 548Q729.0 543 753 548" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '6s' }} />
      <path d="M451 566Q537.5 561 624 566" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '5s' }} />
      <path d="M690 584Q760.5 579 831 584" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '4s' }} />
      <path d="M485 602Q572.0 597 659 602" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '3s' }} />
      <path d="M478 620Q552.5 615 627 620" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '2s' }} />
      <path d="M851 638Q873.5 633 896 638" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '1s' }} />
      <path d="M597 656Q646.0 651 695 656" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '0s' }} />
      <path d="M755 674Q785.0 669 815 674" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '6s' }} />
      <path d="M556 692Q629.0 687 702 692" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '5s' }} />
      <path d="M671 710Q704.0 705 737 710" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '4s' }} />
      <path d="M864 728Q936.5 723 1009 728" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '3s' }} />
      <path d="M469 746Q529.0 741 589 746" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '2s' }} />
      <path d="M871 764Q911.0 759 951 764" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '1s' }} />
      <path d="M885 782Q955.0 777 1025 782" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '0s' }} />
      <path d="M818 800Q895.0 795 972 800" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '6s' }} />
      <path d="M768 818Q816.0 813 864 818" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '5s' }} />
      <path d="M588 836Q615.5 831 643 836" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '4s' }} />
      <path d="M787 854Q842.0 849 897 854" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '3s' }} />
      <path d="M705 872Q794.5 867 884 872" fill="none" stroke="#EAF6EE" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '2s' }} />
      <path d="M-40 115Q116.75 90 245 129L233 320Q188.0 360 -40 370Z" fill="#8B7A6A" />
      <path d="M-40 115Q116.75 90 245 129L240 150Q74.0 128 -40 150Z" fill="#7DC77B" />
      <path d="M213 163Q200 215 207 320" fill="none" stroke="#8B7A6A" strokeWidth="12" opacity=".35" strokeLinecap="round" />
      <path d="M-40 300Q149.75000000000003 275 305 314L293 505Q236.0 545 -40 555Z" fill="#A59383" />
      <path d="M-40 300Q149.75000000000003 275 305 314L300 335Q98.0 313 -40 335Z" fill="#7DC77B" />
      <path d="M273 348Q260 400 267 505" fill="none" stroke="#8B7A6A" strokeWidth="12" opacity=".35" strokeLinecap="round" />
      <path d="M-40 490Q178.9 465 358 504L346 760Q278.40000000000003 800 -40 810Z" fill="#B4A391" />
      <path d="M-40 490Q178.9 465 358 504L353 525Q119.20000000000002 503 -40 525Z" fill="#7DC77B" />
      <path d="M326 538Q313 590 320 760" fill="none" stroke="#8B7A6A" strokeWidth="12" opacity=".35" strokeLinecap="round" />
      <defs>
        <clipPath id="waterfall-clipD0">
          <path d="M85 125Q142.6 113 213 127C203 206.60000000000002 235 278.0 248 329Q149.0 344 71 329C93 247.39999999999998 78 186.2 85 125Z" fill="white" />
        </clipPath>
      </defs>
      <path d="M85 125Q142.6 113 213 127C203 206.60000000000002 235 278.0 248 329Q149.0 344 71 329C93 247.39999999999998 78 186.2 85 125Z" fill="url(#waterfall-fallD)" />
      <g clipPath="url(#waterfall-clipD0)">
        <g className="animated stream" style={{ '--t': '3.8s' }}>
          <path d="M97.0 -15Q92.0 20 102.0 77" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M97.0 125Q92.0 160 102.0 217" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M97.0 265Q92.0 300 102.0 357" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M97.0 405Q92.0 440 102.0 497" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M111.22222222222223 -15Q106.22222222222223 20 116.22222222222223 77" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M111.22222222222223 125Q106.22222222222223 160 116.22222222222223 217" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M111.22222222222223 265Q106.22222222222223 300 116.22222222222223 357" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M111.22222222222223 405Q106.22222222222223 440 116.22222222222223 497" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M125.44444444444444 -15Q120.44444444444444 20 130.44444444444446 77" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M125.44444444444444 125Q120.44444444444444 160 130.44444444444446 217" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M125.44444444444444 265Q120.44444444444444 300 130.44444444444446 357" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M125.44444444444444 405Q120.44444444444444 440 130.44444444444446 497" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M139.66666666666666 -15Q134.66666666666666 20 144.66666666666666 77" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M139.66666666666666 125Q134.66666666666666 160 144.66666666666666 217" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M139.66666666666666 265Q134.66666666666666 300 144.66666666666666 357" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M139.66666666666666 405Q134.66666666666666 440 144.66666666666666 497" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M153.88888888888889 -15Q148.88888888888889 20 158.88888888888889 77" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M153.88888888888889 125Q148.88888888888889 160 158.88888888888889 217" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M153.88888888888889 265Q148.88888888888889 300 158.88888888888889 357" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M153.88888888888889 405Q148.88888888888889 440 158.88888888888889 497" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M168.11111111111111 -15Q163.11111111111111 20 173.11111111111111 77" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M168.11111111111111 125Q163.11111111111111 160 173.11111111111111 217" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M168.11111111111111 265Q163.11111111111111 300 173.11111111111111 357" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M168.11111111111111 405Q163.11111111111111 440 173.11111111111111 497" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M182.33333333333331 -15Q177.33333333333331 20 187.33333333333331 77" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M182.33333333333331 125Q177.33333333333331 160 187.33333333333331 217" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M182.33333333333331 265Q177.33333333333331 300 187.33333333333331 357" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M182.33333333333331 405Q177.33333333333331 440 187.33333333333331 497" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M196.55555555555554 -15Q191.55555555555554 20 201.55555555555554 77" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M196.55555555555554 125Q191.55555555555554 160 201.55555555555554 217" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M196.55555555555554 265Q191.55555555555554 300 201.55555555555554 357" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M196.55555555555554 405Q191.55555555555554 440 201.55555555555554 497" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M210.77777777777777 -15Q205.77777777777777 20 215.77777777777777 77" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.77777777777777 125Q205.77777777777777 160 215.77777777777777 217" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.77777777777777 265Q205.77777777777777 300 215.77777777777777 357" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.77777777777777 405Q205.77777777777777 440 215.77777777777777 497" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
        </g>
      </g>
      <ellipse cx="155.4" cy="337" rx="99.84" ry="22" fill="#CDE8DB" />
      <ellipse cx="75" cy="333" rx="21" ry="14" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="97" cy="334" rx="22" ry="15" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="119" cy="330" rx="28" ry="13" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="141" cy="327" rx="27" ry="16" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="162" cy="333" rx="27" ry="16" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="184" cy="330" rx="17" ry="9" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="206" cy="336" rx="17" ry="15" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="228" cy="335" rx="29" ry="12" fill="#FFFDF8" opacity=".75" />
      <defs>
        <clipPath id="waterfall-clipD1">
          <path d="M125 311Q193.85000000000002 299 278 313C268 395.4 300 469.25 313 522Q201.5 537 111 522C133 437.6 118 374.3 125 311Z" fill="white" />
        </clipPath>
      </defs>
      <path d="M125 311Q193.85000000000002 299 278 313C268 395.4 300 469.25 313 522Q201.5 537 111 522C133 437.6 118 374.3 125 311Z" fill="url(#waterfall-fallD)" />
      <g clipPath="url(#waterfall-clipD1)">
        <g className="animated stream" style={{ '--t': '4.2s' }}>
          <path d="M137.0 171Q132.0 206 142.0 263" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M137.0 311Q132.0 346 142.0 403" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M137.0 451Q132.0 486 142.0 543" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M137.0 591Q132.0 626 142.0 683" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M154.0 171Q149.0 206 159.0 263" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M154.0 311Q149.0 346 159.0 403" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M154.0 451Q149.0 486 159.0 543" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M154.0 591Q149.0 626 159.0 683" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M171.0 171Q166.0 206 176.0 263" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M171.0 311Q166.0 346 176.0 403" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M171.0 451Q166.0 486 176.0 543" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M171.0 591Q166.0 626 176.0 683" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M188.0 171Q183.0 206 193.0 263" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M188.0 311Q183.0 346 193.0 403" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M188.0 451Q183.0 486 193.0 543" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M188.0 591Q183.0 626 193.0 683" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M205.0 171Q200.0 206 210.0 263" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M205.0 311Q200.0 346 210.0 403" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M205.0 451Q200.0 486 210.0 543" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M205.0 591Q200.0 626 210.0 683" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M222.0 171Q217.0 206 227.0 263" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M222.0 311Q217.0 346 227.0 403" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M222.0 451Q217.0 486 227.0 543" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M222.0 591Q217.0 626 227.0 683" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M239.0 171Q234.0 206 244.0 263" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M239.0 311Q234.0 346 244.0 403" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M239.0 451Q234.0 486 244.0 543" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M239.0 591Q234.0 626 244.0 683" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M256.0 171Q251.0 206 261.0 263" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M256.0 311Q251.0 346 261.0 403" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M256.0 451Q251.0 486 261.0 543" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M256.0 591Q251.0 626 261.0 683" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M273.0 171Q268.0 206 278.0 263" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M273.0 311Q268.0 346 278.0 403" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M273.0 451Q268.0 486 278.0 543" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M273.0 591Q268.0 626 278.0 683" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
        </g>
      </g>
      <ellipse cx="209.15" cy="530" rx="119.34" ry="22" fill="#CDE8DB" />
      <ellipse cx="115" cy="524" rx="29" ry="9" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="140" cy="529" rx="16" ry="9" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="166" cy="522" rx="19" ry="16" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="191" cy="527" rx="24" ry="13" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="217" cy="527" rx="21" ry="15" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="242" cy="523" rx="26" ry="12" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="268" cy="524" rx="24" ry="15" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="293" cy="526" rx="27" ry="11" fill="#FFFDF8" opacity=".75" />
      <defs>
        <clipPath id="waterfall-clipD2">
          <path d="M158 502Q239.0 490 338 504C328 604.0 360 693.25 373 757Q248.0 772 144 757C166 655.0 151 578.5 158 502Z" fill="white" />
        </clipPath>
      </defs>
      <path d="M158 502Q239.0 490 338 504C328 604.0 360 693.25 373 757Q248.0 772 144 757C166 655.0 151 578.5 158 502Z" fill="url(#waterfall-fallD)" />
      <g clipPath="url(#waterfall-clipD2)">
        <g className="animated stream" style={{ '--t': '4.6s' }}>
          <path d="M170.0 362Q165.0 397 175.0 454" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M170.0 502Q165.0 537 175.0 594" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M170.0 642Q165.0 677 175.0 734" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M170.0 782Q165.0 817 175.0 874" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M190.0 362Q185.0 397 195.0 454" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M190.0 502Q185.0 537 195.0 594" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M190.0 642Q185.0 677 195.0 734" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M190.0 782Q185.0 817 195.0 874" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M210.0 362Q205.0 397 215.0 454" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.0 502Q205.0 537 215.0 594" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.0 642Q205.0 677 215.0 734" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.0 782Q205.0 817 215.0 874" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M230.0 362Q225.0 397 235.0 454" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M230.0 502Q225.0 537 235.0 594" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M230.0 642Q225.0 677 235.0 734" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M230.0 782Q225.0 817 235.0 874" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M250.0 362Q245.0 397 255.0 454" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M250.0 502Q245.0 537 255.0 594" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M250.0 642Q245.0 677 255.0 734" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M250.0 782Q245.0 817 255.0 874" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M270.0 362Q265.0 397 275.0 454" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M270.0 502Q265.0 537 275.0 594" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M270.0 642Q265.0 677 275.0 734" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M270.0 782Q265.0 817 275.0 874" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M290.0 362Q285.0 397 295.0 454" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M290.0 502Q285.0 537 295.0 594" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M290.0 642Q285.0 677 295.0 734" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M290.0 782Q285.0 817 295.0 874" fill="none" stroke="#FFFDF8" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M310.0 362Q305.0 397 315.0 454" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M310.0 502Q305.0 537 315.0 594" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M310.0 642Q305.0 677 315.0 734" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M310.0 782Q305.0 817 315.0 874" fill="none" stroke="#FFFDF8" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M330.0 362Q325.0 397 335.0 454" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M330.0 502Q325.0 537 335.0 594" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M330.0 642Q325.0 677 335.0 734" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M330.0 782Q325.0 817 335.0 874" fill="none" stroke="#FFFDF8" strokeWidth="9" strokeLinecap="round" opacity=".48" />
        </g>
      </g>
      <ellipse cx="257.0" cy="765" rx="140.4" ry="22" fill="#CDE8DB" />
      <ellipse cx="148" cy="762" rx="16" ry="13" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="177" cy="759" rx="17" ry="14" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="207" cy="757" rx="16" ry="13" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="236" cy="757" rx="28" ry="12" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="265" cy="758" rx="25" ry="13" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="294" cy="759" rx="23" ry="14" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="324" cy="763" rx="16" ry="10" fill="#FFFDF8" opacity=".75" />
      <ellipse cx="353" cy="756" rx="17" ry="15" fill="#FFFDF8" opacity=".75" />
      <path d="M1440 270Q1290 239 1180 305Q1090 331 1080 410Q1000 435 1020 520Q980 593 1070 660Q1200 720 1440 720Z" fill="#9A887A" />
      <path d="M1440 420Q1280 390 1200 450Q1140 490 1110 570Q1200 566 1440 610Z" fill="#B4A18D" />
      <path d="M1440 270Q1290 239 1180 305Q1090 331 1080 410Q1145 390 1200 385Q1330 365 1440 390Z" fill="#7DC77B" />
      <path d="M1080 410Q1150 390 1200 385Q1330 365 1440 390L1440 411Q1270 390 1110 433Z" fill="#D9828B" />
      <path d="M1190 351Q1260 320 1266 262Q1280 193 1230 132Q1185 85 1170-30H1280Q1290 55 1320 95Q1360 146 1340 228Q1325 295 1384 356Q1330 340 1290 349Q1250 365 1190 351Z" fill="#8B3E3B" />
      <path d="M1290 208Q1230 145 1125 124Q1030 100 1000 24L1045 7Q1090 66 1175 79Q1270 91 1310 140Z" fill="#8B3E3B" />
      <path d="M1310 180Q1340 85 1440 42V110Q1360 130 1335 220Z" fill="#8B3E3B" />
      <path d="M1279 330Q1320 260 1306 195Q1286 130 1240 86" fill="none" stroke="#A6524E" strokeWidth="13" strokeLinecap="round" opacity=".7" />
      <g transform="translate(1120 5) scale(1.25)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '0s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1350 25) scale(1.55)" color="#7DC77B">
        <g className="animated canopy" style={{ '--d': '-1s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1010 -30) scale(0.8)" color="#D9828B">
        <g className="animated canopy" style={{ '--d': '-2s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1430 125) scale(0.92)" color="#F7C6D4">
        <g className="animated canopy" style={{ '--d': '-3s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1210 84) scale(0.8)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-4s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1370 -65) scale(1.1)" color="#7DC77B">
        <g className="animated canopy" style={{ '--d': '-5s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <ellipse cx="535" cy="609" rx="63" ry="14" fill="none" stroke="#EAF6EE" strokeWidth="2" opacity=".55" />
      <ellipse cx="535" cy="603" rx="48" ry="18" fill="#8B7A6A" />
      <ellipse cx="535" cy="595" rx="48" ry="16" fill="#B1A090" />
      <ellipse cx="525" cy="591" rx="23.04" ry="4" fill="#D1C2AE" opacity=".45" />
      <ellipse cx="636" cy="620" rx="58" ry="14" fill="none" stroke="#EAF6EE" strokeWidth="2" opacity=".55" />
      <ellipse cx="636" cy="614" rx="43" ry="18" fill="#8B7A6A" />
      <ellipse cx="636" cy="606" rx="43" ry="16" fill="#B1A090" />
      <ellipse cx="626" cy="602" rx="20.64" ry="4" fill="#D1C2AE" opacity=".45" />
      <ellipse cx="733" cy="611" rx="62" ry="14" fill="none" stroke="#EAF6EE" strokeWidth="2" opacity=".55" />
      <ellipse cx="733" cy="605" rx="47" ry="18" fill="#8B7A6A" />
      <ellipse cx="733" cy="597" rx="47" ry="16" fill="#B1A090" />
      <ellipse cx="723" cy="593" rx="22.56" ry="4" fill="#D1C2AE" opacity=".45" />
      <ellipse cx="835" cy="623" rx="57" ry="14" fill="none" stroke="#EAF6EE" strokeWidth="2" opacity=".55" />
      <ellipse cx="835" cy="617" rx="42" ry="18" fill="#8B7A6A" />
      <ellipse cx="835" cy="609" rx="42" ry="16" fill="#B1A090" />
      <ellipse cx="825" cy="605" rx="20.16" ry="4" fill="#D1C2AE" opacity=".45" />
      <ellipse cx="934" cy="613" rx="63" ry="14" fill="none" stroke="#EAF6EE" strokeWidth="2" opacity=".55" />
      <ellipse cx="934" cy="607" rx="48" ry="18" fill="#8B7A6A" />
      <ellipse cx="934" cy="599" rx="48" ry="16" fill="#B1A090" />
      <ellipse cx="924" cy="595" rx="23.04" ry="4" fill="#D1C2AE" opacity=".45" />
      <path d="M0 775Q110 754 220 818Q285 855 345 900H0Z" fill="#4D8856" />
      <path d="M1440 750Q1320 755 1240 815Q1170 850 1090 900H1440Z" fill="#4D8856" />
      <g transform="translate(7 922) scale(0.7584680166633793)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '0s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(13 896) scale(1.1298820143721957)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-1s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(106 896) scale(1.2835949271049367)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '-2s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(64 928) scale(0.9804320830291229)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-3s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(57 922) scale(0.9939306833154127)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '-4s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(175 919) scale(0.6503388603619411)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-5s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(13 903) scale(0.965721343556718)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '-6s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(101 879) scale(0.7100115608453031)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-7s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(147 893) scale(1.1205243097442903)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '-8s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(192 920) scale(0.8238531942111862)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-9s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(111 885)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-8" y="-8" width="16" height="16" />
      </g>
      <g transform="translate(17 856)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-9" y="-9" width="18" height="18" />
      </g>
      <g transform="translate(122 866)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(50 866)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(53 871)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-11" y="-11" width="22" height="22" />
      </g>
      <g transform="translate(37 871)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-9" y="-9" width="18" height="18" />
      </g>
      <g transform="translate(19 867)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(68 868)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(151 895)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(143 866)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-11" y="-11" width="22" height="22" />
      </g>
      <g transform="translate(137 859)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-9" y="-9" width="18" height="18" />
      </g>
      <g transform="translate(72 893)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(111 888)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-15" y="-15" width="30" height="30" />
      </g>
      <g transform="translate(48 894)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-15" y="-15" width="30" height="30" />
      </g>
      <g transform="translate(111 876)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-11" y="-11" width="22" height="22" />
      </g>
      <g transform="translate(1317 885) scale(1.1069184697142298)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '0s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1272 890) scale(0.6659322962830199)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-1s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1322 902) scale(0.8624164002749293)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '-2s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1411 927) scale(1.2076551191508336)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-3s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1249 901) scale(0.6257796039768182)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '-4s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1332 929) scale(1.1804782544208479)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-5s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1297 879) scale(0.7310600559659968)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '-6s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1286 888) scale(0.9392123983940149)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-7s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1309 880) scale(1.0548414867348002)" color="#78B86F">
        <g className="animated canopy" style={{ '--d': '-8s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1368 899) scale(1.13513495998687)" color="#296B36">
        <g className="animated canopy" style={{ '--d': '-9s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1376 886)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-12" y="-12" width="24" height="24" />
      </g>
      <g transform="translate(1376 868)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-8" y="-8" width="16" height="16" />
      </g>
      <g transform="translate(1316 878)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-8" y="-8" width="16" height="16" />
      </g>
      <g transform="translate(1319 889)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-15" y="-15" width="30" height="30" />
      </g>
      <g transform="translate(1419 871)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(1413 873)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(1323 858)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-8" y="-8" width="16" height="16" />
      </g>
      <g transform="translate(1379 882)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-14" y="-14" width="28" height="28" />
      </g>
      <g transform="translate(1338 861)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-14" y="-14" width="28" height="28" />
      </g>
      <g transform="translate(1331 893)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(1425 895)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(1319 855)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-15" y="-15" width="30" height="30" />
      </g>
      <g transform="translate(1358 856)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-15" y="-15" width="30" height="30" />
      </g>
      <g transform="translate(1283 850)" color="#FAE89D">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(1401 879)" color="#F2B3AD">
        <path d="M0 0Q-2 10 0 18" stroke="#7DC77B" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(145 743)">
        <g className="animated mist" style={{ '--d': '0s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(185 758)">
        <g className="animated mist" style={{ '--d': '-1s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(225 743)">
        <g className="animated mist" style={{ '--d': '-2s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(265 758)">
        <g className="animated mist" style={{ '--d': '-3s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(305 743)">
        <g className="animated mist" style={{ '--d': '-4s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(152 736)" color="#F2B3AD">
        <g className="animated rise" style={{ '--t': '11.74s', '--d': '-7.70s' }}>
          <use href="#waterfall-spark" x="-4" y="-4" width="8" height="8" />
        </g>
      </g>
      <g transform="translate(106 537)" color="#FAE89D">
        <g className="animated rise" style={{ '--t': '9.44s', '--d': '-7.75s' }}>
          <use href="#waterfall-spark" x="-4" y="-4" width="8" height="8" />
        </g>
      </g>
      <g transform="translate(149 473)" color="#F2B3AD">
        <g className="animated rise" style={{ '--t': '8.26s', '--d': '-3.04s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(232 628)" color="#FAE89D">
        <g className="animated rise" style={{ '--t': '11.00s', '--d': '-8.80s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(281 774)" color="#F2B3AD">
        <g className="animated rise" style={{ '--t': '9.46s', '--d': '-9.17s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(112 657)" color="#FAE89D">
        <g className="animated rise" style={{ '--t': '8.05s', '--d': '-6.22s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(330 645)" color="#F2B3AD">
        <g className="animated rise" style={{ '--t': '9.80s', '--d': '-4.80s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(329 534)" color="#FAE89D">
        <g className="animated rise" style={{ '--t': '9.61s', '--d': '-6.59s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(242 636)" color="#F2B3AD">
        <g className="animated rise" style={{ '--t': '8.98s', '--d': '-5.21s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(295 714)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '10.68s', '--d': '-2.35s' }}>
          <use href="#waterfall-spark" x="-4" y="-4" width="8" height="8" />
        </g>
      </g>
      <g transform="translate(165 712)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '11.00s', '--d': '-4.70s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(330 635)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '8.29s', '--d': '-5.42s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(200 574)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '11.38s', '--d': '-6.44s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(94 638)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '9.03s', '--d': '-6.00s' }}>
          <use href="#waterfall-spark" x="-4" y="-4" width="8" height="8" />
        </g>
      </g>
      <g transform="translate(244 438)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '9.15s', '--d': '-5.90s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(143 478)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '10.45s', '--d': '-7.19s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(210 669)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '8.97s', '--d': '-8.40s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(322 533)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '8.04s', '--d': '-6.02s' }}>
          <use href="#waterfall-spark" x="-5" y="-5" width="10" height="10" />
        </g>
      </g>
      <g transform="translate(100 731)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '8.98s', '--d': '-6.21s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(143 580)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '11.09s', '--d': '-8.64s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(271 468)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '10.75s', '--d': '-3.87s' }}>
          <use href="#waterfall-spark" x="-4" y="-4" width="8" height="8" />
        </g>
      </g>
      <g transform="translate(176 436)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '8.87s', '--d': '-6.49s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(162 431)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '9.59s', '--d': '-3.84s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(1204 625)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '11.93s', '--d': '-1.76s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(1118 481)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '10.88s', '--d': '-5.49s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(1298 727)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '10.59s', '--d': '-1.30s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(1110 424)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '11.13s', '--d': '-4.87s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(1281 502)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '11.76s', '--d': '-2.75s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(1282 654)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '9.80s', '--d': '-3.69s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(1333 777)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '11.14s', '--d': '-8.59s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(1311 787)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '11.54s', '--d': '-9.50s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(1180 694)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '8.64s', '--d': '-5.32s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(1189 551)" color="#F2B3AD">
        <g className="animated rise extra" style={{ '--t': '9.53s', '--d': '-7.20s' }}>
          <use href="#waterfall-spark" x="-5" y="-5" width="10" height="10" />
        </g>
      </g>
      <g transform="translate(1197 769)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '10.56s', '--d': '-4.48s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
    </svg>
  );
}

function NightScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
      <path d="M0 0H1440V900H0Z" fill="url(#waterfall-skyN)" />
      <ellipse cx="361" cy="172" rx="1.6404180259766088" ry="1.445526903693736" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '0s' }} />
      <ellipse cx="1054" cy="267" rx="1.636595900984319" ry="0.9340669580065888" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="1068" cy="203" rx="0.7436701449490712" ry="1.5501581836939882" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="428" cy="219" rx="1.2446109652551895" ry="1.2389695237897134" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="1107" cy="118" rx="0.8918343284187055" ry="0.6684263606471413" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="506" cy="212" rx="0.9988339666422884" ry="0.6926963405352468" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="733" cy="54" rx="1.0114989354170398" ry="1.1275303382588264" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="835" cy="200" rx="1.1989382788426381" ry="1.4377501466706475" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="1035" cy="112" rx="0.8849364980974798" ry="1.5286751571728423" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '6s' }} />
      <ellipse cx="737" cy="141" rx="1.0445066223522501" ry="1.4131825418259163" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="712" cy="197" rx="1.653659136187053" ry="1.026763702738887" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="751" cy="232" rx="1.428017019394359" ry="0.8793672604946081" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="953" cy="262" rx="1.5357146690882408" ry="1.5917981683355291" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="792" cy="225" rx="0.6773526231323106" ry="0.7119508237840337" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="344" cy="101" rx="0.7350599772860659" ry="1.0175220490067924" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="826" cy="124" rx="1.3539467737502409" ry="1.4974301757598862" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="992" cy="16" rx="1.9603679132510785" ry="0.6593819077741968" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '5s' }} />
      <ellipse cx="367" cy="179" rx="1.2384263406427847" ry="1.0874896905288367" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="383" cy="272" rx="1.0319978064356385" ry="0.8051726778012278" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="1078" cy="203" rx="1.268971239076476" ry="1.6061352166569738" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="558" cy="277" rx="1.4370083566249319" ry="1.293934934544085" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="758" cy="278" rx="1.5838667501085282" ry="1.4510320721282395" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="369" cy="164" rx="1.4164227646782022" ry="0.7005090613357959" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="598" cy="16" rx="0.9575940933187601" ry="1.0003794681649634" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="556" cy="247" rx="1.0057556943335677" ry="0.9381051190565852" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '4s' }} />
      <ellipse cx="774" cy="245" rx="1.0695745500538256" ry="1.068869389921482" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="397" cy="107" rx="0.851620016274699" ry="1.644882485747389" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="748" cy="24" rx="1.7450775398995004" ry="1.4172631864103917" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="750" cy="222" rx="1.1846784142358389" ry="1.5362469783180248" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="917" cy="124" rx="1.7501425372710124" ry="0.8993205469285221" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="466" cy="261" rx="0.674697809957184" ry="1.2097246372165198" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="737" cy="86" rx="0.8986882469112324" ry="1.233320479890034" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="1108" cy="93" rx="1.6517211758017671" ry="1.0016513515097398" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '3s' }} />
      <ellipse cx="734" cy="32" rx="0.6405300613056504" ry="0.6867637059320484" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="1091" cy="142" rx="1.3318739524593077" ry="0.999360081353857" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="595" cy="78" rx="0.8373803322470909" ry="0.87386178238966" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="666" cy="49" rx="0.6516605957325464" ry="1.245776011152046" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="1051" cy="85" rx="0.9198168188483684" ry="1.1697723273497633" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="651" cy="75" rx="1.3326191779268097" ry="0.8649562489081835" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="487" cy="72" rx="1.7486276745748515" ry="1.6732805890604392" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="1030" cy="277" rx="1.4233530892854243" ry="0.7389410341983725" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '2s' }} />
      <ellipse cx="946" cy="239" rx="0.8080224794678179" ry="1.1411447140373439" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="757" cy="136" rx="1.080783359268535" ry="1.4168137555808704" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="501" cy="176" rx="0.8164069530616369" ry="0.9958281737415376" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="756" cy="48" rx="1.9587096534045854" ry="0.7111434191659999" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="741" cy="256" rx="0.969139041124371" ry="0.8655547487501286" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="557" cy="157" rx="1.3265298103354946" ry="1.556359903821768" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="505" cy="78" rx="1.8548724976122877" ry="1.1078172919019902" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="716" cy="156" rx="1.127870338499128" ry="0.9095918799476341" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '1s' }} />
      <ellipse cx="341" cy="82" rx="1.230552511248314" ry="0.6628154491480123" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="955" cy="241" rx="1.957758437767135" ry="1.198204134952197" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="919" cy="267" rx="1.3507989739672377" ry="0.750712004842684" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="710" cy="75" rx="1.8692779573710263" ry="0.7383661215145981" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="361" cy="209" rx="1.3162791382129366" ry="1.0375730718699776" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="565" cy="99" rx="1.1716241499896782" ry="1.3400821549697413" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="911" cy="178" rx="1.7488149790729963" ry="0.7687293425404982" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="818" cy="167" rx="0.7370527702843332" ry="0.6137983740609763" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '0s' }} />
      <ellipse cx="712" cy="253" rx="1.9416026193993372" ry="0.9478738335333905" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="942" cy="51" rx="1.9100119133124345" ry="1.4464609389519532" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="392" cy="117" rx="0.7514563866346988" ry="1.6989824358541648" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="627" cy="84" rx="0.719564296025285" ry="0.6726369789525126" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="640" cy="167" rx="1.589734898073873" ry="0.9806373873693611" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="909" cy="134" rx="1.1633294160752587" ry="1.4321981176786194" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="917" cy="137" rx="0.7020559789036359" ry="1.5344617649095846" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="816" cy="16" rx="1.3796466370740195" ry="0.6454593021362937" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '6s' }} />
      <ellipse cx="760" cy="240" rx="0.647294645543291" ry="0.9155960056460366" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="838" cy="114" rx="1.0380216387124044" ry="1.0469365546453617" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="1015" cy="177" rx="1.781585824230309" ry="1.0342920330779815" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="715" cy="276" rx="1.0614842087244742" ry="1.5373734959282" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="367" cy="146" rx="0.9285130138606563" ry="1.444591839568135" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="895" cy="250" rx="1.7449434541037432" ry="1.0419703400669524" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="404" cy="287" rx="1.4140319223842157" ry="0.9102919227223412" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="597" cy="29" rx="1.9943835956645564" ry="0.6538609443748846" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '5s' }} />
      <ellipse cx="474" cy="179" rx="0.623662763392831" ry="0.9160193220253512" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="934" cy="253" rx="0.7873946333896369" ry="0.9937186090129985" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="345" cy="145" rx="1.255128717441011" ry="0.86638619036453" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="824" cy="113" rx="1.8699409300074454" ry="0.6113485806011094" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="946" cy="271" rx="1.4440728803726532" ry="1.2476719872749555" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="580" cy="78" rx="1.0126273894651159" ry="1.451013880046002" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="1108" cy="206" rx="0.704583845103693" ry="0.678227630682275" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="726" cy="111" rx="0.6172386352666362" ry="0.8387900307847924" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '4s' }} />
      <ellipse cx="994" cy="221" rx="1.5576828374615928" ry="1.5441017351093371" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="1063" cy="11" rx="1.4791973215177854" ry="0.7094489464304049" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="386" cy="104" rx="1.1608702677012643" ry="1.6811831277723064" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="510" cy="18" rx="0.767346492954907" ry="1.3917042768707875" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="892" cy="198" rx="1.4399849134086766" ry="1.3125504801043566" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="463" cy="10" rx="1.6328161016938667" ry="1.1370019529913553" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="528" cy="259" rx="0.8083165051902709" ry="0.9693908600339303" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="912" cy="49" rx="0.9847683860177938" ry="0.9716686025466652" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '3s' }} />
      <ellipse cx="677" cy="240" rx="1.0773156890028492" ry="1.662478689704184" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="1045" cy="231" rx="1.7002164318019943" ry="1.544481696055164" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="732" cy="121" rx="0.7939912822054238" ry="0.9544599717552539" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="664" cy="282" rx="0.8909049929513161" ry="0.8824805054934224" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="722" cy="136" rx="1.6075944010842127" ry="0.7880929704447546" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="1029" cy="239" rx="0.6459676480764981" ry="1.6246144715073365" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="501" cy="177" rx="1.7587088421320023" ry="1.1914721557262777" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="456" cy="205" rx="0.8746776087058025" ry="1.3619203737570955" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '2s' }} />
      <ellipse cx="865" cy="131" rx="0.7321543020770507" ry="1.0058073056447465" fill="#FFFDF8" opacity=".45" style={{ '--d': '1s' }} />
      <ellipse cx="600" cy="44" rx="1.2433274443751903" ry="0.8133863243001419" fill="#FFFDF8" opacity=".45" style={{ '--d': '0s' }} />
      <ellipse cx="505" cy="187" rx="1.407427804300581" ry="1.0758759436596061" fill="#FFFDF8" opacity=".45" style={{ '--d': '6s' }} />
      <ellipse cx="736" cy="40" rx="1.4839951357186336" ry="1.1064418995619856" fill="#FFFDF8" opacity=".45" style={{ '--d': '5s' }} />
      <ellipse cx="366" cy="104" rx="1.5397306110678461" ry="1.5592317122278498" fill="#FFFDF8" opacity=".45" style={{ '--d': '4s' }} />
      <ellipse cx="704" cy="93" rx="1.43358450423206" ry="0.7550895814476588" fill="#FFFDF8" opacity=".45" style={{ '--d': '3s' }} />
      <ellipse cx="1101" cy="67" rx="1.2052781808649502" ry="1.446038561751783" fill="#FFFDF8" opacity=".45" style={{ '--d': '2s' }} />
      <ellipse cx="695" cy="201" rx="1.867820091835462" ry="1.3876000368600512" fill="#FFFDF8" opacity=".45" className="animated twinkle" style={{ '--d': '1s' }} />
      <ellipse cx="930" cy="106" rx="100" ry="100" fill="url(#waterfall-gold)" opacity=".22" />
      <path d="M925 65A45 45 0 1 0 969 135A39 39 0 0 1 925 65Z" fill="#FAE89D" />
      <g transform="translate(360 55)">
        <g className="animated meteor" style={{ '--d': '0s', '--c': '0s' }}>
          <use href="#waterfall-meteorShape" />
        </g>
      </g>
      <g transform="translate(560 45)">
        <g className="animated meteor" style={{ '--d': '-6s', '--c': '-15s' }}>
          <use href="#waterfall-meteorShape" />
        </g>
      </g>
      <g transform="translate(790 35)">
        <g className="animated meteor" style={{ '--d': '-12s', '--c': '-30s' }}>
          <use href="#waterfall-meteorShape" />
        </g>
      </g>
      <path d="M0 330Q190 195 410 290T810 315Q1000 215 1440 320V560H0Z" fill="#344451" />
      <path d="M0 410Q210 255 460 350Q610 405 790 342Q1030 260 1440 415V620H0Z" fill="#293C48" />
      <path d="M0 480Q260 370 460 405Q620 446 700 375Q825 347 950 405Q1170 430 1440 370V900H0Z" fill="#263B37" />
      <path d="M640 350C575 420 765 445 692 509C610 581 414 550 367 641C311 751 476 808 0 900H1440V670C1170 641 1125 553 904 518C766 496 869 439 779 390Q742 367 750 350Z" fill="url(#waterfall-riverN)" />
      <path d="M0 835C340 770 370 719 481 686Q710 612 928 660Q1140 710 1440 743V900H0Z" fill="#2E747E" opacity=".45" />
      <path d="M499 530Q587.5 525 676 530" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '0s' }} />
      <path d="M693 548Q754.5 543 816 548" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '6s' }} />
      <path d="M726 566Q766.5 561 807 566" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '5s' }} />
      <path d="M844 584Q889.0 579 934 584" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '4s' }} />
      <path d="M859 602Q930.0 597 1001 602" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '3s' }} />
      <path d="M557 620Q589.0 615 621 620" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '2s' }} />
      <path d="M704 638Q752.5 633 801 638" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '1s' }} />
      <path d="M579 656Q646.5 651 714 656" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '0s' }} />
      <path d="M617 674Q656.5 669 696 674" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '6s' }} />
      <path d="M720 692Q751.5 687 783 692" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '5s' }} />
      <path d="M554 710Q592.5 705 631 710" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '4s' }} />
      <path d="M712 728Q759.5 723 807 728" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '3s' }} />
      <path d="M510 746Q561.0 741 612 746" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '2s' }} />
      <path d="M798 764Q850.5 759 903 764" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '1s' }} />
      <path d="M559 782Q601.0 777 643 782" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '0s' }} />
      <path d="M437 800Q482.5 795 528 800" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '6s' }} />
      <path d="M805 818Q891.5 813 978 818" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '5s' }} />
      <path d="M815 836Q847.5 831 880 836" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '4s' }} />
      <path d="M751 854Q819.0 849 887 854" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '3s' }} />
      <path d="M809 872Q895.5 867 982 872" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".25" className="animated ripple" style={{ '--d': '2s' }} />
      <path d="M-40 115Q116.75 90 245 129L233 320Q188.0 360 -40 370Z" fill="#3D4051" />
      <path d="M-40 115Q116.75 90 245 129L240 150Q74.0 128 -40 150Z" fill="#344D42" />
      <path d="M213 163Q200 215 207 320" fill="none" stroke="#3D4051" strokeWidth="12" opacity=".35" strokeLinecap="round" />
      <path d="M-40 300Q149.75000000000003 275 305 314L293 505Q236.0 545 -40 555Z" fill="#484454" />
      <path d="M-40 300Q149.75000000000003 275 305 314L300 335Q98.0 313 -40 335Z" fill="#344D42" />
      <path d="M273 348Q260 400 267 505" fill="none" stroke="#3D4051" strokeWidth="12" opacity=".35" strokeLinecap="round" />
      <path d="M-40 490Q178.9 465 358 504L346 760Q278.40000000000003 800 -40 810Z" fill="#55515D" />
      <path d="M-40 490Q178.9 465 358 504L353 525Q119.20000000000002 503 -40 525Z" fill="#344D42" />
      <path d="M326 538Q313 590 320 760" fill="none" stroke="#3D4051" strokeWidth="12" opacity=".35" strokeLinecap="round" />
      <defs>
        <clipPath id="waterfall-clipN0">
          <path d="M85 125Q142.6 113 213 127C203 206.60000000000002 235 278.0 248 329Q149.0 344 71 329C93 247.39999999999998 78 186.2 85 125Z" fill="white" />
        </clipPath>
      </defs>
      <path d="M85 125Q142.6 113 213 127C203 206.60000000000002 235 278.0 248 329Q149.0 344 71 329C93 247.39999999999998 78 186.2 85 125Z" fill="url(#waterfall-fallN)" />
      <g clipPath="url(#waterfall-clipN0)">
        <g className="animated stream" style={{ '--t': '3.8s' }}>
          <path d="M97.0 -15Q92.0 20 102.0 77" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M97.0 125Q92.0 160 102.0 217" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M97.0 265Q92.0 300 102.0 357" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M97.0 405Q92.0 440 102.0 497" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M111.22222222222223 -15Q106.22222222222223 20 116.22222222222223 77" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M111.22222222222223 125Q106.22222222222223 160 116.22222222222223 217" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M111.22222222222223 265Q106.22222222222223 300 116.22222222222223 357" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M111.22222222222223 405Q106.22222222222223 440 116.22222222222223 497" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M125.44444444444444 -15Q120.44444444444444 20 130.44444444444446 77" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M125.44444444444444 125Q120.44444444444444 160 130.44444444444446 217" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M125.44444444444444 265Q120.44444444444444 300 130.44444444444446 357" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M125.44444444444444 405Q120.44444444444444 440 130.44444444444446 497" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M139.66666666666666 -15Q134.66666666666666 20 144.66666666666666 77" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M139.66666666666666 125Q134.66666666666666 160 144.66666666666666 217" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M139.66666666666666 265Q134.66666666666666 300 144.66666666666666 357" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M139.66666666666666 405Q134.66666666666666 440 144.66666666666666 497" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M153.88888888888889 -15Q148.88888888888889 20 158.88888888888889 77" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M153.88888888888889 125Q148.88888888888889 160 158.88888888888889 217" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M153.88888888888889 265Q148.88888888888889 300 158.88888888888889 357" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M153.88888888888889 405Q148.88888888888889 440 158.88888888888889 497" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M168.11111111111111 -15Q163.11111111111111 20 173.11111111111111 77" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M168.11111111111111 125Q163.11111111111111 160 173.11111111111111 217" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M168.11111111111111 265Q163.11111111111111 300 173.11111111111111 357" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M168.11111111111111 405Q163.11111111111111 440 173.11111111111111 497" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M182.33333333333331 -15Q177.33333333333331 20 187.33333333333331 77" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M182.33333333333331 125Q177.33333333333331 160 187.33333333333331 217" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M182.33333333333331 265Q177.33333333333331 300 187.33333333333331 357" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M182.33333333333331 405Q177.33333333333331 440 187.33333333333331 497" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M196.55555555555554 -15Q191.55555555555554 20 201.55555555555554 77" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M196.55555555555554 125Q191.55555555555554 160 201.55555555555554 217" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M196.55555555555554 265Q191.55555555555554 300 201.55555555555554 357" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M196.55555555555554 405Q191.55555555555554 440 201.55555555555554 497" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M210.77777777777777 -15Q205.77777777777777 20 215.77777777777777 77" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.77777777777777 125Q205.77777777777777 160 215.77777777777777 217" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.77777777777777 265Q205.77777777777777 300 215.77777777777777 357" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.77777777777777 405Q205.77777777777777 440 215.77777777777777 497" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
        </g>
      </g>
      <ellipse cx="155.4" cy="337" rx="99.84" ry="22" fill="#8FC8C1" />
      <ellipse cx="75" cy="328" rx="16" ry="12" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="97" cy="327" rx="29" ry="13" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="119" cy="329" rx="16" ry="17" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="141" cy="328" rx="27" ry="14" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="162" cy="335" rx="17" ry="10" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="184" cy="330" rx="16" ry="11" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="206" cy="327" rx="27" ry="9" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="228" cy="328" rx="25" ry="16" fill="#A1D4D4" opacity=".75" />
      <defs>
        <clipPath id="waterfall-clipN1">
          <path d="M125 311Q193.85000000000002 299 278 313C268 395.4 300 469.25 313 522Q201.5 537 111 522C133 437.6 118 374.3 125 311Z" fill="white" />
        </clipPath>
      </defs>
      <path d="M125 311Q193.85000000000002 299 278 313C268 395.4 300 469.25 313 522Q201.5 537 111 522C133 437.6 118 374.3 125 311Z" fill="url(#waterfall-fallN)" />
      <g clipPath="url(#waterfall-clipN1)">
        <g className="animated stream" style={{ '--t': '4.2s' }}>
          <path d="M137.0 171Q132.0 206 142.0 263" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M137.0 311Q132.0 346 142.0 403" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M137.0 451Q132.0 486 142.0 543" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M137.0 591Q132.0 626 142.0 683" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M154.0 171Q149.0 206 159.0 263" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M154.0 311Q149.0 346 159.0 403" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M154.0 451Q149.0 486 159.0 543" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M154.0 591Q149.0 626 159.0 683" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M171.0 171Q166.0 206 176.0 263" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M171.0 311Q166.0 346 176.0 403" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M171.0 451Q166.0 486 176.0 543" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M171.0 591Q166.0 626 176.0 683" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M188.0 171Q183.0 206 193.0 263" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M188.0 311Q183.0 346 193.0 403" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M188.0 451Q183.0 486 193.0 543" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M188.0 591Q183.0 626 193.0 683" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M205.0 171Q200.0 206 210.0 263" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M205.0 311Q200.0 346 210.0 403" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M205.0 451Q200.0 486 210.0 543" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M205.0 591Q200.0 626 210.0 683" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M222.0 171Q217.0 206 227.0 263" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M222.0 311Q217.0 346 227.0 403" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M222.0 451Q217.0 486 227.0 543" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M222.0 591Q217.0 626 227.0 683" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M239.0 171Q234.0 206 244.0 263" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M239.0 311Q234.0 346 244.0 403" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M239.0 451Q234.0 486 244.0 543" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M239.0 591Q234.0 626 244.0 683" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M256.0 171Q251.0 206 261.0 263" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M256.0 311Q251.0 346 261.0 403" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M256.0 451Q251.0 486 261.0 543" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M256.0 591Q251.0 626 261.0 683" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M273.0 171Q268.0 206 278.0 263" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M273.0 311Q268.0 346 278.0 403" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M273.0 451Q268.0 486 278.0 543" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M273.0 591Q268.0 626 278.0 683" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
        </g>
      </g>
      <ellipse cx="209.15" cy="530" rx="119.34" ry="22" fill="#8FC8C1" />
      <ellipse cx="115" cy="520" rx="25" ry="14" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="140" cy="529" rx="29" ry="11" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="166" cy="521" rx="26" ry="10" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="191" cy="526" rx="18" ry="15" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="217" cy="525" rx="17" ry="12" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="242" cy="519" rx="28" ry="14" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="268" cy="523" rx="20" ry="12" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="293" cy="522" rx="26" ry="11" fill="#A1D4D4" opacity=".75" />
      <defs>
        <clipPath id="waterfall-clipN2">
          <path d="M158 502Q239.0 490 338 504C328 604.0 360 693.25 373 757Q248.0 772 144 757C166 655.0 151 578.5 158 502Z" fill="white" />
        </clipPath>
      </defs>
      <path d="M158 502Q239.0 490 338 504C328 604.0 360 693.25 373 757Q248.0 772 144 757C166 655.0 151 578.5 158 502Z" fill="url(#waterfall-fallN)" />
      <g clipPath="url(#waterfall-clipN2)">
        <g className="animated stream" style={{ '--t': '4.6s' }}>
          <path d="M170.0 362Q165.0 397 175.0 454" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M170.0 502Q165.0 537 175.0 594" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M170.0 642Q165.0 677 175.0 734" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M170.0 782Q165.0 817 175.0 874" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M190.0 362Q185.0 397 195.0 454" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M190.0 502Q185.0 537 195.0 594" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M190.0 642Q185.0 677 195.0 734" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M190.0 782Q185.0 817 195.0 874" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M210.0 362Q205.0 397 215.0 454" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.0 502Q205.0 537 215.0 594" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.0 642Q205.0 677 215.0 734" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M210.0 782Q205.0 817 215.0 874" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M230.0 362Q225.0 397 235.0 454" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M230.0 502Q225.0 537 235.0 594" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M230.0 642Q225.0 677 235.0 734" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M230.0 782Q225.0 817 235.0 874" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M250.0 362Q245.0 397 255.0 454" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M250.0 502Q245.0 537 255.0 594" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M250.0 642Q245.0 677 255.0 734" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M250.0 782Q245.0 817 255.0 874" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M270.0 362Q265.0 397 275.0 454" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M270.0 502Q265.0 537 275.0 594" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M270.0 642Q265.0 677 275.0 734" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M270.0 782Q265.0 817 275.0 874" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M290.0 362Q285.0 397 295.0 454" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M290.0 502Q285.0 537 295.0 594" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M290.0 642Q285.0 677 295.0 734" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M290.0 782Q285.0 817 295.0 874" fill="none" stroke="#90CBE3" strokeWidth="3" strokeLinecap="round" opacity=".48" />
          <path d="M310.0 362Q305.0 397 315.0 454" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M310.0 502Q305.0 537 315.0 594" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M310.0 642Q305.0 677 315.0 734" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M310.0 782Q305.0 817 315.0 874" fill="none" stroke="#90CBE3" strokeWidth="6" strokeLinecap="round" opacity=".48" />
          <path d="M330.0 362Q325.0 397 335.0 454" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M330.0 502Q325.0 537 335.0 594" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M330.0 642Q325.0 677 335.0 734" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
          <path d="M330.0 782Q325.0 817 335.0 874" fill="none" stroke="#90CBE3" strokeWidth="9" strokeLinecap="round" opacity=".48" />
        </g>
      </g>
      <ellipse cx="257.0" cy="765" rx="140.4" ry="22" fill="#8FC8C1" />
      <ellipse cx="148" cy="761" rx="16" ry="17" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="177" cy="764" rx="16" ry="15" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="207" cy="756" rx="22" ry="10" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="236" cy="756" rx="28" ry="10" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="265" cy="761" rx="20" ry="9" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="294" cy="758" rx="27" ry="14" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="324" cy="757" rx="28" ry="10" fill="#A1D4D4" opacity=".75" />
      <ellipse cx="353" cy="763" rx="23" ry="12" fill="#A1D4D4" opacity=".75" />
      <path d="M1440 270Q1290 239 1180 305Q1090 331 1080 410Q1000 435 1020 520Q980 593 1070 660Q1200 720 1440 720Z" fill="#3D3C50" />
      <path d="M1440 420Q1280 390 1200 450Q1140 490 1110 570Q1200 566 1440 610Z" fill="#52465A" />
      <path d="M1440 270Q1290 239 1180 305Q1090 331 1080 410Q1145 390 1200 385Q1330 365 1440 390Z" fill="#314C43" />
      <path d="M1080 410Q1150 390 1200 385Q1330 365 1440 390L1440 411Q1270 390 1110 433Z" fill="#4A3548" />
      <path d="M1190 351Q1260 320 1266 262Q1280 193 1230 132Q1185 85 1170-30H1280Q1290 55 1320 95Q1360 146 1340 228Q1325 295 1384 356Q1330 340 1290 349Q1250 365 1190 351Z" fill="#2B1E28" />
      <path d="M1290 208Q1230 145 1125 124Q1030 100 1000 24L1045 7Q1090 66 1175 79Q1270 91 1310 140Z" fill="#2B1E28" />
      <path d="M1310 180Q1340 85 1440 42V110Q1360 130 1335 220Z" fill="#2B1E28" />
      <path d="M1279 330Q1320 260 1306 195Q1286 130 1240 86" fill="none" stroke="#59404E" strokeWidth="13" strokeLinecap="round" opacity=".7" />
      <g transform="translate(1120 5) scale(1.25)" color="#223532">
        <g className="animated canopy" style={{ '--d': '0s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1350 25) scale(1.55)" color="#4A3548">
        <g className="animated canopy" style={{ '--d': '-1s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1010 -30) scale(0.8)" color="#59445F">
        <g className="animated canopy" style={{ '--d': '-2s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1430 125) scale(0.92)" color="#344B48">
        <g className="animated canopy" style={{ '--d': '-3s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1210 84) scale(0.8)" color="#223532">
        <g className="animated canopy" style={{ '--d': '-4s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <g transform="translate(1370 -65) scale(1.1)" color="#4A3548">
        <g className="animated canopy" style={{ '--d': '-5s' }}>
          <use href="#waterfall-crown" />
        </g>
      </g>
      <ellipse cx="535" cy="609" rx="63" ry="14" fill="none" stroke="#90CBE3" strokeWidth="2" opacity=".55" />
      <ellipse cx="535" cy="603" rx="48" ry="18" fill="#3C4852" />
      <ellipse cx="535" cy="595" rx="48" ry="16" fill="#686574" />
      <ellipse cx="525" cy="591" rx="23.04" ry="4" fill="#8E8998" opacity=".45" />
      <ellipse cx="636" cy="620" rx="58" ry="14" fill="none" stroke="#90CBE3" strokeWidth="2" opacity=".55" />
      <ellipse cx="636" cy="614" rx="43" ry="18" fill="#3C4852" />
      <ellipse cx="636" cy="606" rx="43" ry="16" fill="#686574" />
      <ellipse cx="626" cy="602" rx="20.64" ry="4" fill="#8E8998" opacity=".45" />
      <ellipse cx="733" cy="611" rx="62" ry="14" fill="none" stroke="#90CBE3" strokeWidth="2" opacity=".55" />
      <ellipse cx="733" cy="605" rx="47" ry="18" fill="#3C4852" />
      <ellipse cx="733" cy="597" rx="47" ry="16" fill="#686574" />
      <ellipse cx="723" cy="593" rx="22.56" ry="4" fill="#8E8998" opacity=".45" />
      <ellipse cx="835" cy="623" rx="57" ry="14" fill="none" stroke="#90CBE3" strokeWidth="2" opacity=".55" />
      <ellipse cx="835" cy="617" rx="42" ry="18" fill="#3C4852" />
      <ellipse cx="835" cy="609" rx="42" ry="16" fill="#686574" />
      <ellipse cx="825" cy="605" rx="20.16" ry="4" fill="#8E8998" opacity=".45" />
      <ellipse cx="934" cy="613" rx="63" ry="14" fill="none" stroke="#90CBE3" strokeWidth="2" opacity=".55" />
      <ellipse cx="934" cy="607" rx="48" ry="18" fill="#3C4852" />
      <ellipse cx="934" cy="599" rx="48" ry="16" fill="#686574" />
      <ellipse cx="924" cy="595" rx="23.04" ry="4" fill="#8E8998" opacity=".45" />
      <path d="M0 775Q110 754 220 818Q285 855 345 900H0Z" fill="#223532" />
      <path d="M1440 750Q1320 755 1240 815Q1170 850 1090 900H1440Z" fill="#223532" />
      <g transform="translate(28 901) scale(0.7951528427830851)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '0s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(66 904) scale(0.9961940279631755)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-1s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(179 915) scale(1.1961136414620646)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '-2s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(160 920) scale(1.0935474770148201)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-3s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(142 886) scale(0.7533675407118658)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '-4s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(173 913) scale(1.0230324445947903)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-5s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(9 928) scale(1.132035350968392)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '-6s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(84 888) scale(1.2200720355573078)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-7s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(84 888) scale(1.0760584647732183)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '-8s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(70 920) scale(0.9071151599204261)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-9s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(104 873)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(57 872)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(152 868)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-11" y="-11" width="22" height="22" />
      </g>
      <g transform="translate(84 873)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(15 884)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-9" y="-9" width="18" height="18" />
      </g>
      <g transform="translate(140 877)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(151 868)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-8" y="-8" width="16" height="16" />
      </g>
      <g transform="translate(38 875)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-12" y="-12" width="24" height="24" />
      </g>
      <g transform="translate(64 894)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-12" y="-12" width="24" height="24" />
      </g>
      <g transform="translate(83 890)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-15" y="-15" width="30" height="30" />
      </g>
      <g transform="translate(113 852)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(15 860)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-11" y="-11" width="22" height="22" />
      </g>
      <g transform="translate(68 869)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-12" y="-12" width="24" height="24" />
      </g>
      <g transform="translate(42 883)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-11" y="-11" width="22" height="22" />
      </g>
      <g transform="translate(153 878)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(1288 884) scale(0.7955738816853406)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '0s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1244 879) scale(0.6908807510527853)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-1s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1317 925) scale(0.8601295245204027)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '-2s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1265 894) scale(1.0630009180000133)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-3s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1259 891) scale(1.0661236648883676)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '-4s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1319 871) scale(0.7597624782378953)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-5s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1411 903) scale(0.644907642376703)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '-6s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1394 907) scale(0.7603435169254295)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-7s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1301 919) scale(0.9622902291341846)" color="#2C473D">
        <g className="animated canopy" style={{ '--d': '-8s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1232 917) scale(0.5693417329788413)" color="#39584D">
        <g className="animated canopy" style={{ '--d': '-9s' }}>
          <use href="#waterfall-fern" />
        </g>
      </g>
      <g transform="translate(1389 865)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(1340 888)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-12" y="-12" width="24" height="24" />
      </g>
      <g transform="translate(1380 862)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-11" y="-11" width="22" height="22" />
      </g>
      <g transform="translate(1284 895)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-11" y="-11" width="22" height="22" />
      </g>
      <g transform="translate(1421 889)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-11" y="-11" width="22" height="22" />
      </g>
      <g transform="translate(1341 859)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-14" y="-14" width="28" height="28" />
      </g>
      <g transform="translate(1330 886)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-14" y="-14" width="28" height="28" />
      </g>
      <g transform="translate(1358 852)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-8" y="-8" width="16" height="16" />
      </g>
      <g transform="translate(1314 868)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-13" y="-13" width="26" height="26" />
      </g>
      <g transform="translate(1314 871)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-8" y="-8" width="16" height="16" />
      </g>
      <g transform="translate(1396 861)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-9" y="-9" width="18" height="18" />
      </g>
      <g transform="translate(1285 880)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-9" y="-9" width="18" height="18" />
      </g>
      <g transform="translate(1368 886)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-10" y="-10" width="20" height="20" />
      </g>
      <g transform="translate(1396 883)" color="#B39BAE">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-12" y="-12" width="24" height="24" />
      </g>
      <g transform="translate(1356 858)" color="#C8B77D">
        <path d="M0 0Q-2 10 0 18" stroke="#344D42" fill="none" />
        <use href="#waterfall-bloomA" x="-12" y="-12" width="24" height="24" />
      </g>
      <g transform="translate(145 743)">
        <g className="animated mist" style={{ '--d': '0s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(185 758)">
        <g className="animated mist" style={{ '--d': '-1s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(225 743)">
        <g className="animated mist" style={{ '--d': '-2s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(265 758)">
        <g className="animated mist" style={{ '--d': '-3s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(305 743)">
        <g className="animated mist" style={{ '--d': '-4s' }}>
          <ellipse cx="0" cy="0" rx="105" ry="48" fill="url(#waterfall-mistGlow)" />
        </g>
      </g>
      <g transform="translate(329 435)" color="#90CBE3">
        <g className="animated rise" style={{ '--t': '8.42s', '--d': '-3.03s' }}>
          <use href="#waterfall-spark" x="-4" y="-4" width="8" height="8" />
        </g>
      </g>
      <g transform="translate(192 712)" color="#90CBE3">
        <g className="animated rise" style={{ '--t': '11.03s', '--d': '-7.08s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(87 627)" color="#90CBE3">
        <g className="animated rise" style={{ '--t': '10.58s', '--d': '-4.09s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(330 599)" color="#90CBE3">
        <g className="animated rise" style={{ '--t': '9.50s', '--d': '-6.09s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(299 490)" color="#90CBE3">
        <g className="animated rise" style={{ '--t': '8.41s', '--d': '-6.41s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(159 533)" color="#90CBE3">
        <g className="animated rise" style={{ '--t': '8.74s', '--d': '-2.20s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(336 758)" color="#90CBE3">
        <g className="animated rise" style={{ '--t': '10.66s', '--d': '-9.26s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(312 623)" color="#90CBE3">
        <g className="animated rise" style={{ '--t': '8.76s', '--d': '-1.10s' }}>
          <use href="#waterfall-spark" x="-4" y="-4" width="8" height="8" />
        </g>
      </g>
      <g transform="translate(225 693)" color="#90CBE3">
        <g className="animated rise" style={{ '--t': '9.01s', '--d': '-1.94s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(141 526)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '8.38s', '--d': '-2.19s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(214 618)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '8.23s', '--d': '-9.60s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(292 469)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '8.16s', '--d': '-6.84s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(244 691)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '10.96s', '--d': '-3.19s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(175 500)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '10.72s', '--d': '-8.79s' }}>
          <use href="#waterfall-spark" x="-4" y="-4" width="8" height="8" />
        </g>
      </g>
      <g transform="translate(286 707)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '11.65s', '--d': '-2.84s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(297 461)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '9.93s', '--d': '-4.17s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(152 533)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '10.15s', '--d': '-2.26s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(222 584)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '10.87s', '--d': '-4.93s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(87 508)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '11.98s', '--d': '-5.34s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(229 464)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '10.57s', '--d': '-1.44s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(322 753)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '9.85s', '--d': '-6.54s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(124 696)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '8.05s', '--d': '-8.85s' }}>
          <use href="#waterfall-spark" x="-7" y="-7" width="14" height="14" />
        </g>
      </g>
      <g transform="translate(243 479)" color="#90CBE3">
        <g className="animated rise extra" style={{ '--t': '8.61s', '--d': '-7.43s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(1308 480)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '10.64s', '--d': '-7.47s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(1315 529)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '9.84s', '--d': '-5.34s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(1200 748)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '10.60s', '--d': '-2.51s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(1132 516)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '9.22s', '--d': '-0.27s' }}>
          <use href="#waterfall-spark" x="-6" y="-6" width="12" height="12" />
        </g>
      </g>
      <g transform="translate(1372 677)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '10.19s', '--d': '-3.23s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(1245 551)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '9.64s', '--d': '-4.24s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(1149 577)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '11.30s', '--d': '-4.40s' }}>
          <use href="#waterfall-spark" x="-9" y="-9" width="18" height="18" />
        </g>
      </g>
      <g transform="translate(1374 591)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '10.86s', '--d': '-3.57s' }}>
          <use href="#waterfall-spark" x="-5" y="-5" width="10" height="10" />
        </g>
      </g>
      <g transform="translate(1264 721)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '11.04s', '--d': '-6.00s' }}>
          <use href="#waterfall-spark" x="-5" y="-5" width="10" height="10" />
        </g>
      </g>
      <g transform="translate(1198 634)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '9.80s', '--d': '-6.91s' }}>
          <use href="#waterfall-spark" x="-10" y="-10" width="20" height="20" />
        </g>
      </g>
      <g transform="translate(1348 652)" color="#FAE89D">
        <g className="animated rise extra" style={{ '--t': '8.07s', '--d': '-1.69s' }}>
          <use href="#waterfall-spark" x="-8" y="-8" width="16" height="16" />
        </g>
      </g>
      <g transform="translate(145 805)">
        <g className="animated fly" style={{ '--t': '4.92s', '--d': '0.0s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(81 786)">
        <g className="animated fly" style={{ '--t': '6.73s', '--d': '-0.6s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(276 759)">
        <g className="animated fly" style={{ '--t': '5.58s', '--d': '-1.2s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(297 842)">
        <g className="animated fly" style={{ '--t': '4.88s', '--d': '-1.7999999999999998s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(239 817)">
        <g className="animated fly" style={{ '--t': '6.09s', '--d': '-2.4s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(104 735)">
        <g className="animated fly extra" style={{ '--t': '6.19s', '--d': '-3.0s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(35 758)">
        <g className="animated fly extra" style={{ '--t': '5.60s', '--d': '-3.5999999999999996s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(167 764)">
        <g className="animated fly extra" style={{ '--t': '4.87s', '--d': '-4.2s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(1249 770)">
        <g className="animated fly extra" style={{ '--t': '4.15s', '--d': '-4.8s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(1295 745)">
        <g className="animated fly extra" style={{ '--t': '6.17s', '--d': '-5.3999999999999995s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(1129 832)">
        <g className="animated fly extra" style={{ '--t': '6.16s', '--d': '-6.0s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(1157 772)">
        <g className="animated fly extra" style={{ '--t': '5.54s', '--d': '-6.6s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(1199 751)">
        <g className="animated fly extra" style={{ '--t': '5.54s', '--d': '-7.199999999999999s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(1131 753)">
        <g className="animated fly extra" style={{ '--t': '5.05s', '--d': '-7.8s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(1141 822)">
        <g className="animated fly extra" style={{ '--t': '6.39s', '--d': '-8.4s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
      <g transform="translate(1294 818)">
        <g className="animated fly extra" style={{ '--t': '5.83s', '--d': '-9.0s' }}>
          <use href="#waterfall-flyShape" />
        </g>
      </g>
    </svg>
  );
}

export default function WaterfallScenery() {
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
