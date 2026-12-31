// Tracker Daily — 06c-art.js
// Ilustrasi & ikon doodle (SVG inline) untuk tema pastel.
// Warna diambil dari kelas .ar-* di css/art.css supaya ikut tema (terang/gelap);
// jangan menaruh hex literal di sini. Semua gambar dekoratif → aria-hidden.
// Classic script — urutan load: lihat <script> di public/index.html.
'use strict';

// nama: [viewBox, isi]. Kelas: ar-l = garis, ar-f = bulu, ar-s = belang, ar-b = pipi/telinga.
const ART = {
  'cat-sleep': ['28 32 552 372', `
    <path class="ar-f ar-l" d="M286 116C340 96 410 90 462 112C528 142 566 212 562 280C558 340 520 384 456 388C400 390 350 374 322 336L200 300Z"/>
    <path class="ar-s" d="M352 106C388 96 428 98 458 112C452 146 432 166 404 167C374 166 352 142 352 106Z"/>
    <path class="ar-s" d="M506 146C534 170 550 202 556 236C540 246 514 240 496 222C476 200 478 162 506 146Z"/>
    <path class="ar-n ar-l" d="M446 206C398 206 372 238 374 278C375 296 378 306 384 316"/>
    <path class="ar-f ar-l" d="M518 290C508 326 470 336 432 330C400 324 372 306 344 312C318 318 314 344 332 364C366 396 430 396 482 388C526 380 556 346 562 284"/>
    <path class="ar-s" d="M344 313C366 308 384 314 394 320L390 382C366 378 346 372 334 362C316 342 320 320 344 313Z"/>
    <path class="ar-s" d="M416 328L438 331L444 390L418 389Z"/><path class="ar-s" d="M470 330L488 324L510 382L486 388Z"/>
    <path class="ar-f ar-l" d="M96 268C78 288 82 318 106 330C130 342 164 342 184 326L214 292Z"/>
    <path class="ar-f ar-l" d="M294 270C250 282 208 296 188 318C180 338 196 350 218 349C254 347 290 332 324 330"/>
    <path class="ar-n ar-l" d="M150 316L156 334M166 312L172 331M206 322L202 342M222 316L219 338"/>
    <path class="ar-f ar-l" d="M72 184C64 156 54 126 53 104C54 94 62 94 72 97C90 104 110 114 126 122C154 106 188 100 214 104C224 82 246 56 262 46C270 42 276 46 278 54C286 78 296 104 298 126C318 150 324 182 314 212C302 248 262 272 212 284C160 294 108 282 86 256C70 236 68 208 72 184Z"/>
    <path class="ar-b" d="M70 116C82 122 96 130 106 138C96 146 88 156 82 168C76 150 72 132 70 116Z"/>
    <path class="ar-b" d="M262 66C268 82 274 100 276 118C264 112 252 108 240 106C246 92 254 78 262 66Z"/>
    <path class="ar-s" d="M140 116C146 114 152 114 156 118C162 128 164 140 163 150C158 154 154 152 152 148C146 138 142 128 140 116ZM168 108C174 106 180 108 182 113C184 124 184 136 182 146C178 150 173 148 172 143C169 132 168 120 168 108ZM196 106C202 106 208 109 208 114C208 124 205 134 201 142C196 144 192 141 192 136C193 126 194 116 196 106Z"/>
    <circle class="ar-c" cx="118" cy="250" r="19"/><circle class="ar-c" cx="272" cy="218" r="19"/>
    <path class="ar-n ar-l" d="M121 214C130 230 150 228 158 210M224 194C234 210 252 206 260 188"/>
    <path class="ar-d" d="M188 220C196 217 203 217 208 218C207 225 203 231 199 232C194 231 189 226 188 220Z"/>
    <path class="ar-n ar-l" d="M199 232L200 240M174 244C182 254 196 254 200 240C208 250 222 246 227 234"/>
    <path class="ar-n ar-w" d="M42 248L78 246M50 282C62 276 74 270 84 266M294 190L342 180M296 208L348 214"/>`],

  'cat-peek': ['1134 26 272 154', `
    <path class="ar-n ar-tail" d="M1362 166C1374 150 1360 130 1368 112C1372 102 1380 98 1386 96"/>
    <path class="ar-f ar-l" d="M1176 160C1160 126 1160 88 1176 66C1174 54 1178 42 1186 36C1200 40 1212 48 1220 58C1236 54 1252 54 1268 58C1278 46 1290 38 1306 36C1314 46 1314 58 1312 70C1326 96 1324 128 1312 160Z"/>
    <path class="ar-b" d="M1186 47C1194 51 1202 57 1208 63C1198 67 1190 73 1184 80C1182 68 1183 57 1186 47ZM1304 47C1307 57 1307 68 1305 80C1298 73 1291 67 1282 63C1288 56 1296 51 1304 47Z"/>
    <path class="ar-s" d="M1222 58C1238 54 1252 54 1266 58C1262 72 1254 80 1244 80C1234 80 1226 72 1222 58Z"/>
    <circle class="ar-d" cx="1208" cy="108" r="7"/><circle class="ar-d" cx="1272" cy="108" r="7"/>
    <circle class="ar-c" cx="1194" cy="126" r="10"/><circle class="ar-c" cx="1286" cy="126" r="10"/>
    <path class="ar-d" d="M1235 116H1247L1241 123Z"/>
    <path class="ar-n ar-l ar-thin" d="M1241 123V127M1228 128C1232 134 1240 133 1241 127C1243 133 1250 134 1254 128"/>
    <path class="ar-n ar-w ar-thin" d="M1144 108L1172 112M1146 128L1172 124M1310 112L1336 106M1310 124L1336 128"/>
    <path class="ar-f ar-l" d="M1152 164C1150 148 1160 140 1176 140C1192 140 1202 150 1200 164C1196 176 1156 176 1152 164ZM1282 164C1280 148 1292 140 1306 140C1322 140 1332 150 1330 164C1326 176 1286 176 1282 164Z"/>
    <path class="ar-n ar-l ar-thin" d="M1170 158V170M1182 158V170M1300 158V170M1312 158V170"/>`],

  'cat-wave': ['40 842 264 204', `
    <path class="ar-f ar-l" d="M214 1040C244 1040 262 1012 264 976C266 950 276 936 290 930C294 922 288 916 278 918C254 924 242 948 242 974C242 994 234 1004 222 1006Z"/>
    <path class="ar-s" d="M246 950L268 958L264 978L242 972Z"/>
    <path class="ar-f ar-l" d="M66 1044C66 1024 70 1008 80 994C60 966 60 926 78 898C76 880 80 864 90 856C104 862 116 872 122 884C140 878 162 878 178 884C186 874 200 868 214 870C222 884 220 900 216 910C226 940 222 972 202 994C214 1008 220 1026 222 1044Z"/>
    <path class="ar-b" d="M91 868C99 873 107 880 112 888C102 893 94 900 88 908C86 894 87 880 91 868ZM209 880C213 890 212 900 209 910C204 902 197 896 188 890C194 884 201 881 209 880Z"/>
    <path class="ar-s" d="M132 882C144 879 158 879 168 882C164 896 158 902 150 902C142 902 136 896 132 882Z"/>
    <path class="ar-n ar-l" d="M96 938C102 928 114 928 120 938M160 938C166 928 178 928 184 938"/>
    <circle class="ar-c" cx="92" cy="956" r="12"/><circle class="ar-c" cx="188" cy="956" r="12"/>
    <path class="ar-d" d="M132 942H148L140 951Z"/>
    <path class="ar-n ar-l ar-thin" d="M140 951V956M122 956C126 966 138 966 140 956C143 966 154 966 158 956"/>
    <path class="ar-n ar-w ar-thin" d="M46 938L70 942M48 962L70 958M210 942L232 934M210 958L232 960"/>
    <path class="ar-n ar-l" d="M112 1044C110 1030 116 1022 126 1022M170 1044C172 1030 166 1022 156 1022"/>`],

  'cat-laptop': ['776 508 398 266', `
    <path class="ar-f ar-l" d="M872 742C858 738 846 728 838 712C832 702 820 704 820 714C824 736 842 752 866 756Z"/>
    <path class="ar-f ar-l" d="M876 752C872 700 880 660 900 640C878 610 878 574 892 552C888 538 888 526 896 518C912 522 924 530 932 540C948 536 964 536 978 540C986 530 998 522 1012 520C1018 530 1018 542 1014 554C1030 582 1026 616 1006 640C1030 664 1036 706 1030 752Z"/>
    <path class="ar-b" d="M899 530C908 534 916 540 922 547C912 552 904 558 898 566C895 553 896 541 899 530ZM1007 532C1010 542 1009 554 1006 565C1000 557 993 551 984 547C990 540 998 535 1007 532Z"/>
    <path class="ar-s" d="M936 539C948 536 964 536 974 539C970 556 964 562 955 562C946 562 940 556 936 539Z"/>
    <path class="ar-n ar-l" d="M914 598C920 588 932 588 938 598M972 598C978 588 990 588 996 598"/>
    <circle class="ar-c" cx="910" cy="614" r="11"/><circle class="ar-c" cx="1000" cy="614" r="11"/>
    <path class="ar-d" d="M948 600H964L956 609Z"/>
    <path class="ar-n ar-l ar-thin" d="M956 609V613M942 612C946 621 955 620 956 613C958 620 966 621 970 612"/>
    <path class="ar-n ar-w ar-thin" d="M868 594L890 598M870 616L890 612M1018 598L1040 590M1018 612L1040 614"/>
    <g transform="rotate(-9 826 654)"><rect class="ar-scr ar-l" x="794" y="600" width="62" height="106" rx="9"/><rect class="ar-glass" x="801" y="614" width="48" height="76" rx="4"/></g>
    <path class="ar-f ar-l" d="M800 648C790 650 788 662 792 670C796 680 806 682 808 676M800 662C794 664 794 676 802 680"/>
    <path class="ar-scr ar-l" d="M1032 652L1158 636C1164 635 1167 639 1166 644L1138 742L1014 754Z"/>
    <path class="ar-met ar-l" d="M928 732L1010 716L1022 752L1138 742C1136 750 1130 754 1122 755L1012 766C1004 766 996 764 990 761Z"/>
    <circle class="ar-dot" cx="1090" cy="696" r="11"/>
    <path class="ar-f ar-l" d="M914 684C924 706 944 720 972 724C986 726 994 718 990 710C974 706 960 700 952 690M1000 672C1008 688 1012 702 1006 716C996 722 984 718 980 708"/>`],

  'cat-logo': ['1086 256 220 222', `
    <path class="ar-f ar-l" d="M1142 440C1120 440 1104 424 1102 402C1100 388 1106 380 1114 384C1122 390 1118 402 1126 412L1148 420Z"/>
    <path class="ar-f ar-l" d="M1160 374C1142 390 1130 424 1138 448C1146 470 1210 472 1224 458L1236 392Z"/>
    <path class="ar-f ar-l" d="M1144 304C1138 292 1136 278 1142 268C1156 272 1168 280 1176 290C1190 286 1206 286 1220 290C1226 278 1238 268 1250 266C1258 276 1258 292 1254 304C1266 330 1258 358 1236 372C1212 382 1180 382 1162 372C1138 356 1134 330 1144 304Z"/>
    <path class="ar-b" d="M1146 279C1155 283 1162 289 1167 296C1158 300 1152 306 1148 312C1144 301 1144 289 1146 279ZM1246 277C1250 289 1250 301 1247 312C1242 305 1236 300 1228 296C1233 288 1239 281 1246 277Z"/>
    <path class="ar-s" d="M1184 289C1194 286 1204 286 1212 289C1209 302 1204 307 1198 307C1192 307 1187 302 1184 289Z"/>
    <circle class="ar-d" cx="1174" cy="336" r="6.5"/><circle class="ar-d" cx="1224" cy="336" r="6.5"/>
    <circle class="ar-c" cx="1160" cy="350" r="9"/><circle class="ar-c" cx="1238" cy="350" r="9"/>
    <path class="ar-d" d="M1194 345H1204L1199 351Z"/><path class="ar-n ar-l ar-thin" d="M1199 351V354M1188 354C1191 361 1198 360 1199 354C1201 360 1208 361 1211 354"/>
    <path class="ar-n ar-w ar-thin" d="M1120 338L1142 340M1122 354L1142 352M1256 340L1276 336M1256 352L1274 354"/>
    <g transform="rotate(9 1256 420)"><rect class="ar-pap ar-l" x="1222" y="380" width="66" height="82" rx="6"/><path class="ar-n ar-l ar-thin" d="M1234 374V386M1246 374V386M1258 374V386M1270 374V386M1234 404H1276M1234 420H1276M1234 436H1262"/></g>
    <path class="ar-f ar-l" d="M1176 404C1184 424 1202 434 1222 432C1232 430 1232 418 1222 416"/>`],

  plant: ['732 14 292 430', `
    <path class="ar-n ar-stem" d="M858 268C858 220 856 180 846 150M870 268C872 210 896 160 920 130M876 268C888 236 906 214 930 204M850 268C846 240 838 224 822 212"/>
    <path class="ar-leaf ar-ll" d="M808 40C846 56 872 92 868 140C864 160 852 166 842 160C812 138 802 90 808 40ZM994 28C996 78 976 126 926 146C906 152 894 144 896 124C902 78 942 40 994 28ZM742 146C782 136 822 152 836 192C842 212 832 218 818 216C782 212 754 184 742 146ZM1012 172C986 212 950 230 918 224C902 220 898 208 906 196C926 168 968 158 1012 172Z"/>
    <path class="ar-n ar-ll ar-thin" d="M824 68C842 92 852 122 852 150M976 48C950 78 926 108 910 138M766 160C790 172 812 188 826 206M990 182C962 190 936 200 914 214"/>
    <path class="ar-pot ar-pl" d="M766 300H952L924 418C920 430 800 432 792 420Z"/>
    <path class="ar-potd ar-pl" d="M756 262C758 244 960 242 962 262C964 280 960 306 950 314C900 328 816 328 768 314C758 306 754 282 756 262Z"/>
    <path class="ar-soil ar-pl" d="M772 266C790 254 926 252 946 264C930 282 794 284 772 266Z"/>`],

  calendar: ['336 786 362 328', `
    <g transform="rotate(-5 517 950)"><rect class="ar-pap ar-pl" x="352" y="816" width="328" height="280" rx="22"/>
    <path class="ar-pot ar-pl" d="M352 874V838C352 824 362 816 374 816H658C672 816 680 826 680 838V874Z"/>
    <path class="ar-cell" d="${[[2, 0], [3, 0], [4, 0], [5, 0], [0, 1], [1, 1], [2, 1], [5, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [0, 3], [1, 3], [2, 3]].map(([c, r]) => `M${378 + c * 47} ${894 + r * 49}h22a5 5 0 0 1 5 5v22a5 5 0 0 1 -5 5h-22a5 5 0 0 1 -5 -5v-22a5 5 0 0 1 5 -5z`).join('')}"/>
    <rect class="ar-ok" x="511" y="940" width="38" height="38" rx="10"/><path class="ar-n ar-okl" d="M520 959L528 967L541 951"/>
    <g transform="translate(560 940) scale(.42)"><path class="ar-paw" d="M50 46C66 46 80 62 80 76C80 88 68 90 50 86C32 90 20 88 20 76C20 62 34 46 50 46Z"/><ellipse class="ar-paw" cx="16" cy="44" rx="10" ry="14"/><ellipse class="ar-paw" cx="37" cy="22" rx="10" ry="15"/><ellipse class="ar-paw" cx="63" cy="22" rx="10" ry="15"/><ellipse class="ar-paw" cx="84" cy="44" rx="10" ry="14"/></g>
    ${[396, 452, 508, 564, 620].map((x) => `<rect class="ar-ring ar-pl" x="${x}" y="796" width="15" height="42" rx="7.5"/>`).join('')}</g>`],

  paw: ['2 2 96 90', '<path class="ar-paw" d="M50 46C66 46 80 62 80 76C80 88 68 90 50 86C32 90 20 88 20 76C20 62 34 46 50 46Z"/><ellipse class="ar-paw" cx="16" cy="44" rx="10" ry="14" transform="rotate(-18 16 44)"/><ellipse class="ar-paw" cx="37" cy="22" rx="10" ry="15"/><ellipse class="ar-paw" cx="63" cy="22" rx="10" ry="15"/><ellipse class="ar-paw" cx="84" cy="44" rx="10" ry="14" transform="rotate(18 84 44)"/>'],
  sparkle: ['0 0 48 48', '<path class="ar-spark" d="M20 8C21 20 25 24 37 25C25 26 21 30 20 42C19 30 15 26 3 25C15 24 19 20 20 8Z"/><path class="ar-spark" d="M38 3C38.5 9 40.5 11 46 11.5C40.5 12 38.5 14 38 20C37.5 14 35.5 12 30 11.5C35.5 11 37.5 9 38 3Z"/>'],
  star: ['0 0 40 40', '<path class="ar-spark" d="M20 2C21.5 15 25 18.5 38 20C25 21.5 21.5 25 20 38C18.5 25 15 21.5 2 20C15 18.5 18.5 15 20 2Z"/>'],
  flower: ['0 0 40 40', '<path class="ar-petal" d="M20 17C13 10 15 3 20 3S27 10 20 17ZM23 19C25 9 32 8 35 12S31 21 23 19ZM22 23C31 25 33 32 29 35S20 32 22 23ZM18 23C20 32 14 38 11 35S9 25 18 23ZM17 19C8 21 3 16 5 12S15 9 17 19Z"/><circle class="ar-spark" cx="20" cy="20" r="3.5"/>'],
  sprig: ['0 0 60 70', '<path class="ar-n ar-ll ar-thin2" d="M52 66C40 52 28 34 18 6"/><path class="ar-leaf ar-ll ar-thin2" d="M19 10C10 12 6 6 8 0C16 0 21 4 19 10ZM22 18C32 16 34 8 30 2C22 6 20 12 22 18ZM25 28C14 32 6 26 5 18C15 16 23 20 25 28ZM30 36C42 34 46 24 42 16C32 20 28 28 30 36ZM35 46C23 50 14 44 12 36C23 34 32 38 35 46ZM41 53C52 50 58 42 55 33C44 37 40 45 41 53Z"/>'],
  swirl: ['0 0 70 24', '<path class="ar-n ar-tan" d="M2 18C14 20 26 18 32 10C36 3 28 0 25 6C22 14 34 18 46 13C54 10 60 8 68 6"/>'],

  // ikon kebiasaan (kotak 48)
  'i-water': ['0 0 48 48', '<path class="ar-pap ar-l2" d="M11 5H37L33.5 41C33.3 42.5 32 43.5 30.5 43.5H17.5C16 43.5 14.7 42.5 14.5 41Z"/><path class="ar-water" d="M13.6 20C18 17.5 22 22 26 20C29.5 18.3 32 19 34.5 20L32.5 40C32.4 41 31.5 41.5 30.5 41.5H17.5C16.5 41.5 15.7 41 15.6 40Z"/>'],
  'i-shoe': ['0 0 48 48', '<path class="ar-n ar-l2" d="M2 38H9M4 43H13"/><path class="ar-peach ar-l2" d="M9 10C12 13 16 13 19 9L36 27C41 29 45 31 45 35C45 38 42 39 39 38L21 33C15 31 8 25 6 18Z"/><path class="ar-pap ar-l2" d="M6 19C8 26 15 31 21 33L39 38C42 39 45 38 45 35C46 39 44 42 39 42L20 37C12 34 5 27 6 19Z"/><path class="ar-n ar-l2" d="M22 16L18 20M26 20L22 24M30 24L26 28"/>'],
  'i-dumbbell': ['0 0 48 48', '<g transform="rotate(-35 24 24)"><path class="ar-met ar-l2" d="M15 21H33V27H15Z"/><rect class="ar-lav ar-l2" x="9" y="13" width="7" height="22" rx="2.5"/><rect class="ar-lav ar-l2" x="32" y="13" width="7" height="22" rx="2.5"/><rect class="ar-lav ar-l2" x="4" y="17.5" width="5" height="13" rx="2"/><rect class="ar-lav ar-l2" x="39" y="17.5" width="5" height="13" rx="2"/></g>'],
  'i-book': ['0 0 48 48', '<path class="ar-peach ar-l2" d="M3 12H45V40H28C26 40 25 41 24 42C23 41 22 40 20 40H3Z"/><path class="ar-pap ar-l2" d="M24 12C20 7 12 6 6 8V35C12 33 20 34 24 38C28 34 36 33 42 35V8C36 6 28 7 24 12Z"/><path class="ar-n ar-l2" d="M24 12V38M11 14C14 13.5 17 14 19 15M11 20C14 19.5 17 20 19 21M11 26C14 25.5 17 26 19 27M37 14C34 13.5 31 14 29 15M37 20C34 19.5 31 20 29 21M37 26C34 25.5 31 26 29 27"/>'],
  'i-note': ['0 0 48 48', '<rect class="ar-butter ar-l2" x="6" y="9" width="31" height="34" rx="4"/><path class="ar-n ar-l2" d="M13 5V13M21.5 5V13M30 5V13M13 20H29M13 27H25M13 34H21"/><path class="ar-peach ar-l2" d="M41 18L45.5 22.5L30 39L24 41L25.5 34.5Z"/>'],
  'i-moon': ['0 0 48 48', '<path class="ar-butter ar-l2" d="M23 6C12 9 5 18 7 28C9 39 21 45 31 41C35 39.5 38 37 40 33C32 36 23 32 20 24C18 18 19 11 23 6Z"/><path class="ar-n ar-l2 ar-lav-l" d="M29 14H36L29 22H36M39 5H44L39 11H44"/>'],
  'i-sun': ['0 0 48 48', '<circle class="ar-butter ar-l2" cx="24" cy="24" r="10"/><path class="ar-n ar-l2" d="M24 4V9M24 39V44M4 24H9M39 24H44M10 10L13.5 13.5M34.5 34.5L38 38M10 38L13.5 34.5M34.5 13.5L38 10"/>'],
  'i-mosque': ['0 0 48 48', '<path class="ar-aqua ar-l2" d="M9 26C9 17 18 15 24 8C30 15 39 17 39 26V28H9Z"/><path class="ar-pap ar-l2" d="M8 28H40V43H8Z"/><path class="ar-aqua ar-l2" d="M20 43V37C20 34 22 32 24 32C26 32 28 34 28 37V43Z"/><path class="ar-n ar-l2" d="M24 8V4M13.5 33V37M34.5 33V37"/>'],
  'i-food': ['0 0 48 48', '<path class="ar-n ar-l2" d="M17 6C14 9 20 11 17 15M25 5C22 8 28 11 25 15M33 6C30 9 36 11 33 15"/><path class="ar-pap ar-l2" d="M10 24C12 17 18 19 21 19C26 16 36 18 38 24Z"/><path class="ar-peach ar-l2" d="M4 24H44C44 34 37 41 29 42H19C11 41 4 34 4 24Z"/>'],
  'i-coin': ['0 0 48 48', '<path class="ar-peach ar-l2" d="M6 14C6 11 8 9 11 9H36V16H42V41H10C7.5 41 6 39 6 37Z"/><path class="ar-n ar-l2" d="M36 16H11C8 16 6 15.5 6 13"/><path class="ar-butter ar-l2" d="M31 24H44V33H31C28.5 33 27 31 27 28.5S28.5 24 31 24Z"/><circle class="ar-d" cx="33" cy="28.5" r="1.8"/>'],
  'i-home': ['0 0 48 48', '<path class="ar-pap ar-l2" d="M9 21V42H39V21L24 8Z"/><path class="ar-n ar-l2" d="M4 24L24 6L44 24"/><path class="ar-peach ar-l2" d="M20 42V30H28V42Z"/>'],
  'i-shower': ['0 0 48 48', '<path class="ar-water ar-l2" d="M24 5C31 14 37 21 37 29C37 37 31 43 24 43S11 37 11 29C11 21 17 14 24 5Z"/><path class="ar-n ar-l2 ar-hi" d="M17 29C17 33 19 36 22 37"/>'],
  'i-code': ['0 0 48 48', '<rect class="ar-pap ar-l2" x="8" y="9" width="32" height="23" rx="3"/><path class="ar-met ar-l2" d="M3 36H45L42 41H6Z"/><path class="ar-n ar-l2" d="M19 16L14 20.5L19 25M29 16L34 20.5L29 25"/>'],
  'i-heart': ['0 0 48 48', '<path class="ar-peach ar-l2" d="M24 42C12 33 5 26 5 17C5 11 9.5 7 15 7C19 7 22 9 24 12C26 9 29 7 33 7C38.5 7 43 11 43 17C43 26 36 33 24 42Z"/>'],
  'i-sprout': ['0 0 48 48', '<path class="ar-n ar-ll ar-sw2" d="M24 42V22"/><path class="ar-leaf ar-ll ar-sw2" d="M24 24C12 24 7 17 7 8C18 8 24 14 24 24ZM24 30C24 20 31 15 41 15C41 25 34 30 24 30Z"/><path class="ar-peach ar-l2" d="M12 38H36L34 45H14Z"/>'],

  // ikon fitur landing (doodle, kotak 48)
  'd-flame': ['0 0 48 48', '<path class="ar-peach ar-l2" d="M24 4C26 13 38 17 38 30C38 38 32 44 24 44S10 38 10 30C10 24 13 21 15 17C17 20 18 21 20 22C19 15 20 9 24 4Z"/><path class="ar-butter ar-l2" d="M24 26C28 30 31 32 31 37C31 41 28 44 24 44S17 41 17 37C17 33 21 31 24 26Z"/>'],
  'd-clock': ['0 0 48 48', '<circle class="ar-pap ar-l2" cx="20" cy="20" r="16"/><path class="ar-n ar-l2" d="M20 10V20L27 24"/><path class="ar-butter ar-l2" d="M29 26H45M29 44H45M31 26C31 32 35 33 36 35C35 37 31 38 31 44H43C43 38 39 37 38 35C39 33 43 32 43 26Z"/>'],
  'd-mountain': ['0 0 48 48', '<path class="ar-butter ar-l2" d="M2 42L16 22L24 32L32 16L46 42Z"/><path class="ar-pap ar-l2" d="M27 25L32 16L37 25L34 23L31.5 26L29.5 23Z"/><path class="ar-peach ar-l2" d="M32 16V3L42 6.5L32 10"/>'],
  'd-paper': ['0 0 48 48', '<path class="ar-pap ar-l2" d="M8 6H28L36 14V40C36 42 35 43 33 43H11C9 43 8 42 8 40Z"/><path class="ar-n ar-l2" d="M28 6V14H36M14 20H28M14 27H26M14 34H21"/><path class="ar-peach ar-l2" d="M42 17L46 21L31 37L25 39L27 33Z"/>'],
  'd-chat': ['0 0 48 48', '<path class="ar-aqua ar-l2" d="M22 7C33 7 42 13 42 22C42 31 33 37 22 37C20 37 18 37 16 36.4L7 41L9 32.5C5 30 2 26 2 22C2 13 11 7 22 7Z"/><path class="ar-d" d="M13 20A2.5 2.5 0 1 0 13 25A2.5 2.5 0 1 0 13 20ZM22 20A2.5 2.5 0 1 0 22 25A2.5 2.5 0 1 0 22 20ZM31 20A2.5 2.5 0 1 0 31 25A2.5 2.5 0 1 0 31 20Z"/>'],
  'd-cloud': ['0 0 48 48', '<path class="ar-aqua ar-l2" d="M14 38C7 38 3 33 3 28C3 23 7 19 12 19C13 12 19 7 26 8C32 9 36 13 37 19C42 19 46 23 45 29C44 35 40 38 35 38Z"/><path class="ar-n ar-l2" d="M24 34V20M18 25L24 19L30 25"/>'],
};

function art(name, cls) {
  const a = ART[name];
  if (!a) return '';
  return `<svg class="art${cls ? ` ${cls}` : ''}" viewBox="${a[0]}" aria-hidden="true" focusable="false">${a[1]}</svg>`;
}

// Ikon kebiasaan ditebak dari kata kunci namanya (ID & EN); hanya hiasan,
// tidak disimpan ke data. Urutan penting: yang spesifik lebih dulu.
const HABIT_ART_RULES = [
  [/minum|air\b|water|drink/i, 'i-water'],
  [/shalat|sholat|salat|solat|tahajud|dhuha|doa|pray|masjid|sadaqah|sedekah/i, 'i-mosque'],
  [/tidur|sleep|istirahat/i, 'i-moon'],
  [/bangun|pagi|wake|morning/i, 'i-sun'],
  [/angkat|beban|gym|push|dumb/i, 'i-dumbbell'],
  [/workout|olahraga|lari|jalan|joging|jogging|run|walk|exercise|senam|gerak|move/i, 'i-shoe'],
  [/baca|qur|buku|read|book|belajar|bahasa|study|learn|waqiah|mulk/i, 'i-book'],
  [/pengeluaran|uang|budget|anggaran|tabung|keuangan|tagihan|money|bill|saving/i, 'i-coin'],
  [/evaluasi|jurnal|catat|rencana|review|journal|plan|tulis|write/i, 'i-note'],
  [/makan|meal|sayur|buah|food|protein|sarapan/i, 'i-food'],
  [/mandi|gigi|muka|shower|skincare/i, 'i-shower'],
  [/rumah|domestik|bersih|rapi|tidy|clean|home/i, 'i-home'],
  [/kod|code|editing|video|kerja|work|digital/i, 'i-code'],
  [/keluarga|teman|family|friend|napas|meditasi|breath/i, 'i-heart'],
];

function habitArt(name, cls) {
  const hit = HABIT_ART_RULES.find(([re]) => re.test(String(name || '')));
  return art(hit ? hit[1] : 'i-sprout', cls);
}

// Ikon garis untuk tombol & judul (pengganti emoji sistem yang bentuknya
// berbeda-beda di tiap perangkat). Dipakai lewat uiIcon('edit').
const UI_ICONS = {
  edit: '<path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
  play: '<path d="m8 5 11 7-11 7V5Z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  file: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M4 16v4h16v-4"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
  star: '<path d="M12 4 14.5 9.3 20 10 16 14 17 19.5 12 16.8 7 19.5 8 14 4 10 9.5 9.3 12 4Z"/>',
  pin: '<path d="M9 4h6l-1 6 3 3H7l3-3-1-6ZM12 13v7"/>',
  archive: '<path d="M4 5h16v4H4V5ZM5 9v10h14V9M10 13h4"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  hourglass: '<path d="M7 4h10M7 20h10M8 4c0 5 8 5 8 8s-8 3-8 8M16 4c0 5-8 5-8 8s8 3 8 8"/>',
  calendar: '<path d="M4 6h16v14H4V6ZM4 10h16M8 3v4M16 3v4"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2.5-6 1 1 1.5 2 2 3 1-2 1.5-5 1.5-8Z"/>',
  note: '<path d="M5 4h14v16H5V4ZM9 9h6M9 13h6M9 17h3"/>',
  chart: '<path d="M4 4v16h16M8 16v-4M12 16V8M16 16v-6"/>',
  up: '<path d="M4 17l6-6 4 4 6-8M15 7h5v5"/>',
  down: '<path d="M4 7l6 6 4-4 6 8M15 17h5v-5"/>',
  bolt: '<path d="M13 3 5 13h6l-1 8 8-11h-6l1-7Z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6"/>',
  wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Zm0 0a2 2 0 0 1 2-2h10v2M16 13h4"/>',
  bank: '<path d="M4 10 12 4l8 6H4ZM6 10v8M10 10v8M14 10v8M18 10v8M4 20h16"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2 0 2.8 5 1.2 5 4 0 1.2-1 2-2.5 2-1.2 0-2-.5-2.5-1.5M12 6.5V8M12 16v1.5"/>',
  heart: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11Z"/>',
  bulb: '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 4H9c0-2 0-3-1-4Z"/>',
  warn: '<path d="M12 4 21 20H3L12 4ZM12 10v4M12 17v.5"/>',
  eye: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  open: '<path d="M7 17 17 7M9 7h8v8"/>',
  sparkle: '<path d="M12 4c.5 5 3 7.5 8 8-5 .5-7.5 3-8 8-.5-5-3-7.5-8-8 5-.5 7.5-3 8-8Z"/>',
  sunrise: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 5v4M5 10l2 2M19 10l-2 2"/>',
  steps: '<path d="M4 20h5v-5h5v-5h6"/>',
  case: '<path d="M4 8h16v11H4V8ZM9 8V5h6v3M4 13h16"/>',
  calc: '<path d="M6 3h12v18H6V3ZM9 7h6M9 12h.5M14.5 12h.5M9 16h.5M14.5 16h.5"/>',
};

function uiIcon(name) {
  return `<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${UI_ICONS[name] || ''}</svg>`;
}
