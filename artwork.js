/* =========================================================================
   Per-app tile artwork, keyed by a project's `slug` (see projects.js).
   Each value is an inline SVG drawn on a 320×200 canvas; it's dropped into
   the tile and scaled to fill. An app with no entry here falls back to a
   simple gradient tile automatically — so custom art is optional.
   ========================================================================= */
const ARTWORK = {
  /* Genre Athenaeum — its sign, hung across a snowy window: dusty books on the
     left, the same shelves put right on the right, and the fire between them. */
  "genre-athenaeum": `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ga-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1409"/><stop offset="1" stop-color="#4a2510"/></linearGradient>
        <linearGradient id="ga-wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a3d1e"/><stop offset=".5" stop-color="#8a5730"/><stop offset="1" stop-color="#5c3419"/></linearGradient>
        <linearGradient id="ga-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#081626"/><stop offset="1" stop-color="#345a68"/></linearGradient>
        <radialGradient id="ga-halo"><stop offset="0" stop-color="#ffb050" stop-opacity=".6"/><stop offset="1" stop-color="#ffb050" stop-opacity="0"/></radialGradient>
        <radialGradient id="ga-glow" cx=".5" cy=".86" r=".75"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".5"/><stop offset=".5" stop-color="#ff8a2c" stop-opacity=".14"/><stop offset="1" stop-color="#ff8a2c" stop-opacity="0"/></radialGradient>
        <linearGradient id="ga-sign" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5deaa"/><stop offset="1" stop-color="#c69a56"/></linearGradient>
        <radialGradient id="ga-dark" cx=".5" cy=".6" r=".75"><stop offset=".5" stop-color="#0a0401" stop-opacity="0"/><stop offset="1" stop-color="#0a0401" stop-opacity=".75"/></radialGradient>
        <clipPath id="ga-win"><path d="M114 156V66Q114 26 160 8Q206 26 206 66V156Z"/></clipPath>
        <filter id="ga-drop" x="-10%" y="-30%" width="120%" height="180%"><feDropShadow dx="0" dy="4" stdDeviation="3.5" flood-color="#000" flood-opacity=".65"/></filter>
      </defs>
      <rect width="320" height="200" fill="url(#ga-wall)"/>
      <rect y="172" width="320" height="28" fill="#5a3317"/><path d="M0 180H320M0 190H320" stroke="#3a1e0c" stroke-width="1"/>
      <path d="M108 160V66Q108 22 160 1Q212 22 212 66V160Z" fill="url(#ga-wood)"/>
      <g clip-path="url(#ga-win)"><rect x="110" width="100" height="160" fill="url(#ga-sky)"/><path d="M132 72.0l7.0 21.8h-14.0z" fill="#173440"/><path d="M132 87.6l10.5 21.8h-21.1z" fill="#173440"/><path d="M132 103.2l14.0 21.8h-28.1z" fill="#173440"/><path d="M132 118.8l17.6 21.8h-35.1z" fill="#173440"/><path d="M189 62.0l7.9 24.6h-15.8z" fill="#173440"/><path d="M189 79.6l11.9 24.6h-23.8z" fill="#173440"/><path d="M189 97.2l15.8 24.6h-31.7z" fill="#173440"/><path d="M189 114.8l19.8 24.6h-39.6z" fill="#173440"/><path d="M150 100.0l4.5 14.0h-9.0z" fill="#24495a"/><path d="M150 110.0l6.8 14.0h-13.5z" fill="#24495a"/><path d="M150 120.0l9.0 14.0h-18.0z" fill="#24495a"/><path d="M150 130.0l11.2 14.0h-22.5z" fill="#24495a"/><path d="M176 106.0l4.0 12.3h-7.9z" fill="#24495a"/><path d="M176 114.8l5.9 12.3h-11.9z" fill="#24495a"/><path d="M176 123.6l7.9 12.3h-15.8z" fill="#24495a"/><path d="M176 132.4l9.9 12.3h-19.8z" fill="#24495a"/><path d="M110 150Q160 138 210 150V160H110Z" fill="#8fb0b6"/><g fill="#eaf3f5"><circle cx="170.8" cy="114.9" r="1.1" opacity="0.87"/><circle cx="181.1" cy="139.4" r="0.5" opacity="0.61"/><circle cx="199.0" cy="102.3" r="1.2" opacity="0.41"/><circle cx="157.3" cy="47.5" r="0.9" opacity="0.67"/><circle cx="117.2" cy="43.5" r="0.7" opacity="0.85"/><circle cx="183.4" cy="35.7" r="1.1" opacity="0.43"/><circle cx="170.3" cy="31.2" r="0.5" opacity="0.83"/><circle cx="134.4" cy="43.3" r="1.3" opacity="0.83"/><circle cx="141.5" cy="144.8" r="0.9" opacity="0.72"/><circle cx="134.0" cy="142.0" r="1.1" opacity="0.88"/><circle cx="194.6" cy="54.6" r="0.8" opacity="0.44"/><circle cx="128.8" cy="22.9" r="0.7" opacity="0.68"/><circle cx="116.3" cy="106.2" r="0.8" opacity="0.52"/><circle cx="188.0" cy="79.4" r="0.8" opacity="0.61"/><circle cx="178.0" cy="21.8" r="1.3" opacity="0.36"/><circle cx="182.0" cy="128.9" r="0.5" opacity="0.78"/><circle cx="148.2" cy="92.7" r="0.5" opacity="0.38"/><circle cx="131.9" cy="143.9" r="0.7" opacity="0.77"/><circle cx="197.8" cy="142.1" r="0.8" opacity="0.55"/><circle cx="162.2" cy="119.5" r="0.6" opacity="0.76"/><circle cx="186.2" cy="130.9" r="0.5" opacity="0.87"/><circle cx="124.0" cy="60.3" r="1.0" opacity="0.85"/><circle cx="145.9" cy="139.7" r="0.9" opacity="0.52"/><circle cx="143.9" cy="38.1" r="0.6" opacity="0.43"/><circle cx="176.6" cy="149.6" r="0.6" opacity="0.38"/><circle cx="202.8" cy="86.6" r="0.8" opacity="0.48"/><circle cx="168.3" cy="126.4" r="0.9" opacity="0.58"/><circle cx="120.9" cy="138.6" r="0.5" opacity="0.62"/><circle cx="189.8" cy="31.8" r="1.1" opacity="0.87"/><circle cx="171.5" cy="121.2" r="0.6" opacity="0.59"/><circle cx="129.1" cy="128.9" r="0.7" opacity="0.60"/><circle cx="203.9" cy="129.9" r="1.3" opacity="0.60"/><circle cx="159.0" cy="113.2" r="0.9" opacity="0.51"/><circle cx="151.5" cy="33.9" r="0.8" opacity="0.89"/><circle cx="200.5" cy="99.3" r="0.9" opacity="0.54"/><circle cx="123.8" cy="51.0" r="1.1" opacity="0.83"/><circle cx="147.8" cy="120.9" r="1.1" opacity="0.73"/><circle cx="174.4" cy="117.3" r="0.8" opacity="0.74"/><circle cx="140.7" cy="80.1" r="1.1" opacity="0.73"/><circle cx="141.9" cy="142.6" r="1.0" opacity="0.67"/><circle cx="117.0" cy="88.4" r="0.7" opacity="0.72"/><circle cx="156.7" cy="125.1" r="1.0" opacity="0.79"/><circle cx="146.6" cy="101.6" r="1.1" opacity="0.81"/><circle cx="146.8" cy="128.6" r="1.2" opacity="0.73"/><circle cx="201.9" cy="144.1" r="0.9" opacity="0.64"/><circle cx="130.6" cy="127.8" r="1.2" opacity="0.61"/><circle cx="176.8" cy="111.9" r="1.1" opacity="0.44"/><circle cx="184.7" cy="93.0" r="1.0" opacity="0.58"/></g>
        <path d="M145 0V160M175 0V160M110 62H210M110 128H210" stroke="#5a3317" stroke-width="3"/></g>
      <rect x="7" y="22" width="98" height="152" fill="url(#ga-wood)"/><rect x="12" y="28" width="88" height="140" fill="#1c0e07"/><rect x="15" y="42" width="9.2" height="30" rx=".8" fill="#5c5d61"/><path d="M15.3 47h8.6M15.3 67h8.6" stroke="#4a4b4e" stroke-width="1"/><rect x="15" y="42" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="25" y="39" width="8.2" height="33" rx=".8" fill="#68696d"/><path d="M25.3 44h7.6M25.3 67h7.6" stroke="#4a4b4e" stroke-width="1"/><rect x="25" y="39" width="1.6" height="33" fill="#fff" opacity=".12"/><rect x="34" y="34" width="7.2" height="38" rx=".8" fill="#68696d"/><path d="M34.3 39h6.6M34.3 67h6.6" stroke="#4a4b4e" stroke-width="1"/><rect x="34" y="34" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="50" y="34" width="8.2" height="38" rx=".8" fill="#77787b"/><path d="M50.3 39h7.6M50.3 67h7.6" stroke="#4a4b4e" stroke-width="1"/><rect x="50" y="34" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="59" y="34" width="10.2" height="38" rx=".8" fill="#77787b"/><path d="M59.3 39h9.6M59.3 67h9.6" stroke="#4a4b4e" stroke-width="1"/><rect x="59" y="34" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="70" y="39" width="8.2" height="33" rx=".8" fill="#85868a"/><path d="M70.3 44h7.6M70.3 67h7.6" stroke="#4a4b4e" stroke-width="1"/><rect x="70" y="39" width="1.6" height="33" fill="#fff" opacity=".12"/><rect x="79" y="37" width="7.2" height="35" rx=".8" fill="#85868a"/><path d="M79.3 42h6.6M79.3 67h6.6" stroke="#4a4b4e" stroke-width="1"/><rect x="79" y="37" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="87" y="42" width="10.2" height="30" rx=".8" fill="#85868a"/><path d="M87.3 47h9.6M87.3 67h9.6" stroke="#4a4b4e" stroke-width="1"/><rect x="87" y="42" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="12" y="72" width="88" height="4.5" fill="#7a4a26"/><rect x="12" y="72" width="88" height="1" fill="#b27a45"/><rect x="23" y="84" width="9.2" height="35" rx=".8" fill="#68696d"/><path d="M23.3 89h8.6M23.3 114h8.6" stroke="#4a4b4e" stroke-width="1"/><rect x="23" y="84" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="33" y="81" width="10.2" height="38" rx=".8" fill="#85868a"/><path d="M33.3 86h9.6M33.3 114h9.6" stroke="#4a4b4e" stroke-width="1"/><rect x="33" y="81" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="44" y="86" width="10.2" height="33" rx=".8" fill="#5c5d61"/><path d="M44.3 91h9.6M44.3 114h9.6" stroke="#4a4b4e" stroke-width="1"/><rect x="44" y="86" width="1.6" height="33" fill="#fff" opacity=".12"/><rect x="55" y="86" width="10.2" height="33" rx=".8" fill="#77787b"/><path d="M55.3 91h9.6M55.3 114h9.6" stroke="#4a4b4e" stroke-width="1"/><rect x="55" y="86" width="1.6" height="33" fill="#fff" opacity=".12"/><rect x="66" y="89" width="9.2" height="30" rx=".8" fill="#85868a"/><path d="M66.3 94h8.6M66.3 114h8.6" stroke="#4a4b4e" stroke-width="1"/><rect x="66" y="89" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="76" y="84" width="8.2" height="35" rx=".8" fill="#5c5d61"/><path d="M76.3 89h7.6M76.3 114h7.6" stroke="#4a4b4e" stroke-width="1"/><rect x="76" y="84" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="85" y="81" width="10.2" height="38" rx=".8" fill="#5c5d61"/><path d="M85.3 86h9.6M85.3 114h9.6" stroke="#4a4b4e" stroke-width="1"/><rect x="85" y="81" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="12" y="119" width="88" height="4.5" fill="#7a4a26"/><rect x="12" y="119" width="88" height="1" fill="#b27a45"/><rect x="15" y="128" width="9.2" height="38" rx=".8" fill="#5c5d61"/><path d="M15.3 133h8.6M15.3 161h8.6" stroke="#4a4b4e" stroke-width="1"/><rect x="15" y="128" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="25" y="133" width="10.2" height="33" rx=".8" fill="#85868a"/><path d="M25.3 138h9.6M25.3 161h9.6" stroke="#4a4b4e" stroke-width="1"/><rect x="25" y="133" width="1.6" height="33" fill="#fff" opacity=".12"/><rect x="36" y="128" width="9.2" height="38" rx=".8" fill="#77787b"/><path d="M36.3 133h8.6M36.3 161h8.6" stroke="#4a4b4e" stroke-width="1"/><rect x="36" y="128" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="46" y="131" width="9.2" height="35" rx=".8" fill="#85868a"/><path d="M46.3 136h8.6M46.3 161h8.6" stroke="#4a4b4e" stroke-width="1"/><rect x="46" y="131" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="65" y="133" width="10.2" height="33" rx=".8" fill="#68696d"/><path d="M65.3 138h9.6M65.3 161h9.6" stroke="#4a4b4e" stroke-width="1"/><rect x="65" y="133" width="1.6" height="33" fill="#fff" opacity=".12"/><rect x="76" y="136" width="10.2" height="30" rx=".8" fill="#85868a"/><path d="M76.3 141h9.6M76.3 161h9.6" stroke="#4a4b4e" stroke-width="1"/><rect x="76" y="136" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="87" y="128" width="8.2" height="38" rx=".8" fill="#68696d"/><path d="M87.3 133h7.6M87.3 161h7.6" stroke="#4a4b4e" stroke-width="1"/><rect x="87" y="128" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="12" y="166" width="88" height="4.5" fill="#7a4a26"/><rect x="12" y="166" width="88" height="1" fill="#b27a45"/><rect x="4" y="17" width="104" height="7" rx="1.5" fill="#8a5730"/><rect x="4" y="17" width="104" height="1.4" fill="#c08a52"/>
      <rect x="215" y="22" width="98" height="152" fill="url(#ga-wood)"/><rect x="220" y="28" width="88" height="140" fill="#1c0e07"/><rect x="223" y="37" width="10.2" height="35" rx=".8" fill="#7d45c4"/><path d="M223.3 42h9.6M223.3 67h9.6" stroke="#e9c169" stroke-width="1"/><rect x="223" y="37" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="234" y="37" width="9.2" height="35" rx=".8" fill="#7d45c4"/><path d="M234.3 42h8.6M234.3 67h8.6" stroke="#e9c169" stroke-width="1"/><rect x="234" y="37" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="244" y="42" width="10.2" height="30" rx=".8" fill="#7d45c4"/><path d="M244.3 47h9.6M244.3 67h9.6" stroke="#e9c169" stroke-width="1"/><rect x="244" y="42" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="255" y="37" width="8.2" height="35" rx=".8" fill="#7d45c4"/><path d="M255.3 42h7.6M255.3 67h7.6" stroke="#e9c169" stroke-width="1"/><rect x="255" y="37" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="264" y="37" width="9.2" height="35" rx=".8" fill="#7d45c4"/><path d="M264.3 42h8.6M264.3 67h8.6" stroke="#e9c169" stroke-width="1"/><rect x="264" y="37" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="274" y="34" width="7.2" height="38" rx=".8" fill="#7d45c4"/><path d="M274.3 39h6.6M274.3 67h6.6" stroke="#e9c169" stroke-width="1"/><rect x="274" y="34" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="282" y="42" width="8.2" height="30" rx=".8" fill="#7d45c4"/><path d="M282.3 47h7.6M282.3 67h7.6" stroke="#e9c169" stroke-width="1"/><rect x="282" y="42" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="291" y="42" width="10.2" height="30" rx=".8" fill="#7d45c4"/><path d="M291.3 47h9.6M291.3 67h9.6" stroke="#e9c169" stroke-width="1"/><rect x="291" y="42" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="220" y="72" width="88" height="4.5" fill="#7a4a26"/><rect x="220" y="72" width="88" height="1" fill="#b27a45"/><rect x="223" y="89" width="8.2" height="30" rx=".8" fill="#e2649a"/><path d="M223.3 94h7.6M223.3 114h7.6" stroke="#e9c169" stroke-width="1"/><rect x="223" y="89" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="232" y="81" width="10.2" height="38" rx=".8" fill="#e2649a"/><path d="M232.3 86h9.6M232.3 114h9.6" stroke="#e9c169" stroke-width="1"/><rect x="232" y="81" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="243" y="81" width="10.2" height="38" rx=".8" fill="#e2649a"/><path d="M243.3 86h9.6M243.3 114h9.6" stroke="#e9c169" stroke-width="1"/><rect x="243" y="81" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="254" y="84" width="8.2" height="35" rx=".8" fill="#e2649a"/><path d="M254.3 89h7.6M254.3 114h7.6" stroke="#e9c169" stroke-width="1"/><rect x="254" y="84" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="263" y="84" width="7.2" height="35" rx=".8" fill="#e2649a"/><path d="M263.3 89h6.6M263.3 114h6.6" stroke="#e9c169" stroke-width="1"/><rect x="263" y="84" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="271" y="84" width="10.2" height="35" rx=".8" fill="#e2649a"/><path d="M271.3 89h9.6M271.3 114h9.6" stroke="#e9c169" stroke-width="1"/><rect x="271" y="84" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="282" y="84" width="10.2" height="35" rx=".8" fill="#e2649a"/><path d="M282.3 89h9.6M282.3 114h9.6" stroke="#e9c169" stroke-width="1"/><rect x="282" y="84" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="293" y="81" width="10.2" height="38" rx=".8" fill="#e2649a"/><path d="M293.3 86h9.6M293.3 114h9.6" stroke="#e9c169" stroke-width="1"/><rect x="293" y="81" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="220" y="119" width="88" height="4.5" fill="#7a4a26"/><rect x="220" y="119" width="88" height="1" fill="#b27a45"/><rect x="223" y="128" width="8.2" height="38" rx=".8" fill="#3a9a50"/><path d="M223.3 133h7.6M223.3 161h7.6" stroke="#e9c169" stroke-width="1"/><rect x="223" y="128" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="232" y="136" width="7.2" height="30" rx=".8" fill="#3a9a50"/><path d="M232.3 141h6.6M232.3 161h6.6" stroke="#e9c169" stroke-width="1"/><rect x="232" y="136" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="240" y="136" width="9.2" height="30" rx=".8" fill="#3a9a50"/><path d="M240.3 141h8.6M240.3 161h8.6" stroke="#e9c169" stroke-width="1"/><rect x="240" y="136" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="250" y="131" width="7.2" height="35" rx=".8" fill="#3a9a50"/><path d="M250.3 136h6.6M250.3 161h6.6" stroke="#e9c169" stroke-width="1"/><rect x="250" y="131" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="258" y="128" width="7.2" height="38" rx=".8" fill="#3a9a50"/><path d="M258.3 133h6.6M258.3 161h6.6" stroke="#e9c169" stroke-width="1"/><rect x="258" y="128" width="1.6" height="38" fill="#fff" opacity=".12"/><rect x="266" y="136" width="7.2" height="30" rx=".8" fill="#3a9a50"/><path d="M266.3 141h6.6M266.3 161h6.6" stroke="#e9c169" stroke-width="1"/><rect x="266" y="136" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="274" y="136" width="8.2" height="30" rx=".8" fill="#3a9a50"/><path d="M274.3 141h7.6M274.3 161h7.6" stroke="#e9c169" stroke-width="1"/><rect x="274" y="136" width="1.6" height="30" fill="#fff" opacity=".12"/><rect x="283" y="131" width="8.2" height="35" rx=".8" fill="#3a9a50"/><path d="M283.3 136h7.6M283.3 161h7.6" stroke="#e9c169" stroke-width="1"/><rect x="283" y="131" width="1.6" height="35" fill="#fff" opacity=".12"/><rect x="292" y="133" width="10.2" height="33" rx=".8" fill="#3a9a50"/><path d="M292.3 138h9.6M292.3 161h9.6" stroke="#e9c169" stroke-width="1"/><rect x="292" y="133" width="1.6" height="33" fill="#fff" opacity=".12"/><rect x="220" y="166" width="88" height="4.5" fill="#7a4a26"/><rect x="220" y="166" width="88" height="1" fill="#b27a45"/><rect x="212" y="17" width="104" height="7" rx="1.5" fill="#8a5730"/><rect x="212" y="17" width="104" height="1.4" fill="#c08a52"/>
      <rect x="116" y="146" width="4" height="14" fill="#f1dfb8"/><circle cx="118" cy="141" r="15" fill="url(#ga-halo)"/><path d="M118 135q4 6 0 10q-4 -4 0 -10z" fill="#ffd27a"/><rect x="200" y="146" width="4" height="14" fill="#f1dfb8"/><circle cx="202" cy="141" r="15" fill="url(#ga-halo)"/><path d="M202 135q4 6 0 10q-4 -4 0 -10z" fill="#ffd27a"/><rect x="124" y="151" width="4" height="9" fill="#f1dfb8"/><circle cx="126" cy="146" r="15" fill="url(#ga-halo)"/><path d="M126 140q4 6 0 10q-4 -4 0 -10z" fill="#ffd27a"/><rect x="192" y="151" width="4" height="9" fill="#f1dfb8"/><circle cx="194" cy="146" r="15" fill="url(#ga-halo)"/><path d="M194 140q4 6 0 10q-4 -4 0 -10z" fill="#ffd27a"/>
      <rect width="320" height="200" fill="url(#ga-glow)"/>
      <path d="M160 128Q182 150 180 168Q178 184 160 184Q142 184 140 168Q139 156 148 146Q150 156 154 154Q150 140 160 128Z" fill="#e2481a"/>
      <path d="M161 142Q175 158 173 170Q171 183 160 183Q149 183 148 170Q148 162 154 156Q157 162 159 160Q157 150 161 142Z" fill="#ff9a2e"/>
      <path d="M160 158Q168 167 167 174Q166 182 160 182Q154 182 153 174Q153 167 160 158Z" fill="#ffe7a0"/>
      <ellipse cx="120" cy="179.6" rx="8.5" ry="6" fill="#4b423b"/><ellipse cx="133" cy="180.4" rx="8.5" ry="6" fill="#5d5249"/><ellipse cx="146" cy="181.2" rx="8.5" ry="6" fill="#544a42"/><ellipse cx="159" cy="181.9" rx="8.5" ry="6" fill="#665a50"/><ellipse cx="172" cy="181.3" rx="8.5" ry="6" fill="#514740"/><ellipse cx="185" cy="180.5" rx="8.5" ry="6" fill="#5a4f46"/><ellipse cx="198" cy="179.7" rx="8.5" ry="6" fill="#473e38"/>
      <rect width="320" height="200" fill="url(#ga-dark)"/>
      <g filter="url(#ga-drop)"><path d="M70 76V58M250 76V58" stroke="#2d1708" stroke-width="2"/>
        <rect x="27" y="74" width="266" height="48" rx="4" fill="url(#ga-sign)"/><rect x="31.5" y="78.5" width="257" height="39" rx="2" fill="none" stroke="#5a3212" stroke-width="1.6"/></g>
      <text x="160" y="109" text-anchor="middle" font-family="'IM Fell English SC', Georgia, serif" font-size="34" fill="#2d1606" textLength="240" lengthAdjust="spacingAndGlyphs">Genre Athenaeum</text>
    </svg>`,

  /* Jigsaw — the word, big, on the table it's played on: dark oak, a pool of
     lamp light, and the game's own display face, finished like the pieces
     themselves (cream card with a speckled grain and a thick cut edge). */
  puzzle: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="pz-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#3a2717"/>
          <stop offset="0.48" stop-color="#26180b"/>
          <stop offset="1" stop-color="#140d06"/>
        </linearGradient>
        <radialGradient id="pz-lamp" cx="0.5" cy="0.44" r="0.62">
          <stop offset="0" stop-color="#ffce8c" stop-opacity="0.16"/>
          <stop offset="1" stop-color="#ffce8c" stop-opacity="0"/>
        </radialGradient>
        <pattern id="pz-grain" width="7" height="200" patternUnits="userSpaceOnUse">
          <rect x="0" y="0" width="1" height="200" fill="#000000" opacity="0.2"/>
          <rect x="3" y="0" width="1" height="200" fill="#ffe9c8" opacity="0.035"/>
        </pattern>
        <!-- The word's finish: cream card lit from above, card-fibre speckle
             kept inside the letters, then a shadow onto the table. -->
        <linearGradient id="pz-ink" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fffaf1"/>
          <stop offset="1" stop-color="#e6dac6"/>
        </linearGradient>
        <filter id="pz-card" x="-10%" y="-20%" width="120%" height="150%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="noise"/>
          <feColorMatrix in="noise" type="matrix" result="speck"
                         values="0 0 0 0 0.42  0 0 0 0 0.3  0 0 0 0 0.18  0.7 0 0 0 -0.3"/>
          <feComposite in="speck" in2="SourceAlpha" operator="in" result="grain"/>
          <feMerge result="card"><feMergeNode in="SourceGraphic"/><feMergeNode in="grain"/></feMerge>
          <feDropShadow in="card" dx="0" dy="4" stdDeviation="3.5" flood-color="#000000" flood-opacity="0.55"/>
        </filter>
        <!-- Two loose pieces, cut with the same knob geometry the real game
             uses: one interior piece and one edge piece with a flat top. -->
        <path id="pz-pc-a" d="M0,0C5.6,0 14,1.23 12.32,1.23C8.96,1.23 8.96,5.88 14,5.88C19.04,5.88 19.04,1.23 15.68,1.23C14,1.23 22.4,0 28,0C28,5.6 29.23,14 29.23,12.32C29.23,8.96 33.88,8.96 33.88,14C33.88,19.04 29.23,19.04 29.23,15.68C29.23,14 28,22.4 28,28C22.4,28 14,29.23 15.68,29.23C19.04,29.23 19.04,33.88 14,33.88C8.96,33.88 8.96,29.23 12.32,29.23C14,29.23 5.6,28 0,28C0,22.4 1.23,14 1.23,15.68C1.23,19.04 5.88,19.04 5.88,14C5.88,8.96 1.23,8.96 1.23,12.32C1.23,14 0,5.6 0,0Z"/>
        <path id="pz-pc-b" d="M0,0C9.33,0 18.67,0 28,0C28,5.6 26.77,14 26.77,12.32C26.77,8.96 22.12,8.96 22.12,14C22.12,19.04 26.77,19.04 26.77,15.68C26.77,14 28,22.4 28,28C22.4,28 14,26.77 15.68,26.77C19.04,26.77 19.04,22.12 14,22.12C8.96,22.12 8.96,26.77 12.32,26.77C14,26.77 5.6,28 0,28C0,22.4 -1.23,14 -1.23,15.68C-1.23,19.04 -5.88,19.04 -5.88,14C-5.88,8.96 -1.23,8.96 -1.23,12.32C-1.23,14 0,5.6 0,0Z"/>
      </defs>
      <rect width="320" height="200" fill="url(#pz-wood)"/>
      <rect width="320" height="200" fill="url(#pz-grain)"/>
      <rect width="320" height="200" fill="url(#pz-lamp)"/>
      <g font-family="'Super Stamped', Georgia, serif" font-size="84" letter-spacing="1" text-anchor="middle" filter="url(#pz-card)">
        <!-- the card's cut edge, showing below each letter -->
        <text x="160" y="134" fill="#b9a587">Jigsaw</text>
        <text x="160" y="130" fill="url(#pz-ink)">Jigsaw</text>
      </g>
      <!-- Two pieces left lying on the table in the clear space above and
           below the word, in the same card finish: cut edge, grain, shadow. -->
      <g transform="translate(262,12) rotate(14) scale(1.15)" filter="url(#pz-card)">
        <use href="#pz-pc-a" fill="#b9a587" transform="translate(0,2.6)"/>
        <use href="#pz-pc-a" fill="url(#pz-ink)"/>
      </g>
      <g transform="translate(34,158) rotate(-16) scale(1.1)" filter="url(#pz-card)">
        <use href="#pz-pc-b" fill="#a8946f" transform="translate(0,2.7)"/>
        <use href="#pz-pc-b" fill="#d8cab2"/>
      </g>
    </svg>`,

  /* Jeopardy — the game's own title: gold "JEOPARDY!" in Anton, skewed like
     the logo, with its hard chiseled black offset shadows, over the app's
     blue spotlight and the original $200-$600 game board, softly blurred. */
  jeopardy: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="lp-bg" cx="0.5" cy="0" r="1.1">
          <stop offset="0" stop-color="#0a12b8"/>
          <stop offset="0.7" stop-color="#020556"/>
          <stop offset="1" stop-color="#01023a"/>
        </radialGradient>
        <linearGradient id="lp-cell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#1731d8"/>
          <stop offset="1" stop-color="#0a1a9e"/>
        </linearGradient>
        <filter id="lp-blur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="5"/>
        </filter>
        <filter id="lp-soft" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="1.1"/>
        </filter>
      </defs>
      <rect width="320" height="200" fill="url(#lp-bg)"/>
      <!-- the board with its dollar values, softly blurred behind the title -->
      <g opacity="0.7" filter="url(#lp-soft)">
        <rect x="14" y="14" width="92" height="52" rx="4" fill="url(#lp-cell)"/>
        <rect x="114" y="14" width="92" height="52" rx="4" fill="url(#lp-cell)"/>
        <rect x="214" y="14" width="92" height="52" rx="4" fill="url(#lp-cell)"/>
        <rect x="14" y="74" width="92" height="52" rx="4" fill="url(#lp-cell)"/>
        <rect x="114" y="74" width="92" height="52" rx="4" fill="url(#lp-cell)"/>
        <rect x="214" y="74" width="92" height="52" rx="4" fill="url(#lp-cell)"/>
        <rect x="14" y="134" width="92" height="52" rx="4" fill="url(#lp-cell)"/>
        <rect x="114" y="134" width="92" height="52" rx="4" fill="url(#lp-cell)"/>
        <rect x="214" y="134" width="92" height="52" rx="4" fill="url(#lp-cell)"/>
        <g font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="21" text-anchor="middle" fill="#ffce4a">
          <text x="60" y="48">$200</text><text x="160" y="48">$200</text><text x="260" y="48">$200</text>
          <text x="60" y="108">$400</text><text x="160" y="108">$400</text><text x="260" y="108">$400</text>
          <text x="60" y="168">$600</text><text x="160" y="168">$600</text><text x="260" y="168">$600</text>
        </g>
      </g>
      <!-- the logo: skewed, with stacked hard shadows, then a soft one -->
      <g font-family="Anton, Impact, sans-serif" font-size="58" letter-spacing="3" text-anchor="middle" transform="translate(160 100) skewX(-6) translate(-160 -100)">
        <text x="168" y="131" fill="#000" opacity="0.65" filter="url(#lp-blur)">JEOPARDY!</text>
        <text x="166" y="127" fill="#000" opacity="0.5">JEOPARDY!</text>
        <text x="164" y="125" fill="#000" opacity="0.75">JEOPARDY!</text>
        <text x="162" y="123" fill="#000" opacity="0.95">JEOPARDY!</text>
        <text x="160" y="121" fill="#ffcc00">JEOPARDY!</text>
      </g>
    </svg>`,

  /* Wishlist — a stylized white price tag reading "wish" in the app's display
     face (Fraunces italic, in its muted green), hanging over a simple version
     of the cottage theme's pixel meadow: sky bands, sun, clouds, two hills,
     a few flowers. The pixel art is run-length rects, one path per colour. */
  wishlist: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="wl-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#1a1a1a" flood-opacity="0.16"/>
        </filter>
      </defs>
      <g shape-rendering="crispEdges">
        <path fill="#5492e0" d="M0 0h28v4h-28zM48 0h272v4h-272zM0 4h20v4h-20zM56 4h92v4h-92zM160 4h160v4h-160zM0 8h16v4h-16zM60 8h84v4h-84zM164 8h156v4h-156zM0 12h16v4h-16zM60 12h80v4h-80zM168 12h152v4h-152zM76 16h4v4h-4zM92 16h4v4h-4zM108 16h4v4h-4zM124 16h4v4h-4zM172 16h4v4h-4zM188 16h4v4h-4zM204 16h4v4h-4zM220 16h4v4h-4zM236 16h4v4h-4zM252 16h4v4h-4zM284 16h4v4h-4zM300 16h4v4h-4zM316 16h4v4h-4z"/>
        <path fill="#90b6df" d="M28 0h20v4h-20zM20 4h36v4h-36zM16 8h16v4h-16zM44 8h16v4h-16zM16 12h12v4h-12zM48 12h12v4h-12zM12 16h4v4h-4zM60 16h4v4h-4z"/>
        <path fill="#ffffff" d="M148 4h12v4h-12zM144 8h20v4h-20zM140 12h28v4h-28zM136 16h36v4h-36zM268 16h16v4h-16zM136 20h36v4h-36zM260 20h28v4h-28zM252 24h40v4h-40zM248 28h52v4h-52zM248 32h52v4h-52zM52 176h4v4h-4zM96 176h4v4h-4zM240 176h4v4h-4zM48 180h4v4h-4zM56 180h4v4h-4zM76 180h4v4h-4zM92 180h4v4h-4zM100 180h4v4h-4zM112 180h4v4h-4zM180 180h4v4h-4zM196 180h4v4h-4zM204 180h4v4h-4zM212 180h4v4h-4zM220 180h4v4h-4zM236 180h4v4h-4zM244 180h4v4h-4zM24 184h4v4h-4zM44 184h4v4h-4zM72 184h4v4h-4zM80 184h4v4h-4zM108 184h4v4h-4zM116 184h4v4h-4zM176 184h4v4h-4zM184 184h4v4h-4zM192 184h4v4h-4zM200 184h4v4h-4zM208 184h4v4h-4zM216 184h4v4h-4zM224 184h4v4h-4zM20 188h4v4h-4zM28 188h4v4h-4zM68 188h4v4h-4zM88 188h4v4h-4zM232 188h4v4h-4zM64 192h4v4h-4zM72 192h4v4h-4zM84 192h4v4h-4zM92 192h4v4h-4zM228 192h4v4h-4zM236 192h4v4h-4z"/>
        <path fill="#fff4cf" d="M32 8h12v4h-12zM28 12h4v4h-4zM44 12h4v4h-4zM24 16h4v4h-4zM48 16h4v4h-4zM20 20h4v4h-4zM52 20h4v4h-4zM20 24h4v4h-4zM52 24h4v4h-4zM20 28h4v4h-4zM52 28h4v4h-4zM24 32h4v4h-4zM48 32h4v4h-4zM28 36h4v4h-4zM44 36h4v4h-4zM32 40h12v4h-12z"/>
        <path fill="#fffcec" d="M32 12h12v4h-12zM28 16h20v4h-20zM24 20h28v4h-28zM24 24h28v4h-28zM24 28h28v4h-28zM28 32h20v4h-20zM32 36h12v4h-12z"/>
        <path fill="#62a0e8" d="M0 16h12v4h-12zM64 16h12v4h-12zM80 16h12v4h-12zM96 16h12v4h-12zM112 16h12v4h-12zM128 16h8v4h-8zM176 16h12v4h-12zM192 16h12v4h-12zM208 16h12v4h-12zM224 16h12v4h-12zM240 16h12v4h-12zM256 16h12v4h-12zM288 16h12v4h-12zM304 16h12v4h-12zM0 20h12v4h-12zM64 20h72v4h-72zM172 20h88v4h-88zM288 20h32v4h-32zM0 24h12v4h-12zM64 24h76v4h-76zM168 24h84v4h-84zM292 24h28v4h-28zM0 28h12v4h-12zM64 28h184v4h-184zM300 28h20v4h-20zM4 32h4v4h-4zM68 32h4v4h-4zM76 32h4v4h-4zM84 32h4v4h-4zM92 32h4v4h-4zM100 32h4v4h-4zM108 32h4v4h-4zM116 32h4v4h-4zM124 32h4v4h-4zM132 32h4v4h-4zM140 32h4v4h-4zM148 32h4v4h-4zM156 32h4v4h-4zM164 32h4v4h-4zM172 32h4v4h-4zM180 32h4v4h-4zM188 32h4v4h-4zM196 32h4v4h-4zM204 32h4v4h-4zM212 32h4v4h-4zM220 32h4v4h-4zM228 32h4v4h-4zM236 32h4v4h-4zM244 32h4v4h-4zM300 32h4v4h-4zM308 32h4v4h-4zM316 32h4v4h-4z"/>
        <path fill="#99bfe5" d="M16 16h8v4h-8zM52 16h8v4h-8zM12 20h8v4h-8zM56 20h8v4h-8zM12 24h8v4h-8zM56 24h8v4h-8zM12 28h8v4h-8zM56 28h8v4h-8zM12 32h4v4h-4zM20 32h4v4h-4zM52 32h4v4h-4zM60 32h4v4h-4z"/>
        <path fill="#e6eef4" d="M140 24h28v4h-28zM252 36h44v4h-44z"/>
        <path fill="#74b0ee" d="M0 32h4v4h-4zM8 32h4v4h-4zM64 32h4v4h-4zM72 32h4v4h-4zM80 32h4v4h-4zM88 32h4v4h-4zM96 32h4v4h-4zM104 32h4v4h-4zM112 32h4v4h-4zM120 32h4v4h-4zM128 32h4v4h-4zM136 32h4v4h-4zM144 32h4v4h-4zM152 32h4v4h-4zM160 32h4v4h-4zM168 32h4v4h-4zM176 32h4v4h-4zM184 32h4v4h-4zM192 32h4v4h-4zM200 32h4v4h-4zM208 32h4v4h-4zM216 32h4v4h-4zM224 32h4v4h-4zM232 32h4v4h-4zM240 32h4v4h-4zM304 32h4v4h-4zM312 32h4v4h-4zM0 36h16v4h-16zM60 36h192v4h-192zM296 36h24v4h-24zM0 40h16v4h-16zM60 40h260v4h-260zM0 44h20v4h-20zM56 44h264v4h-264zM0 48h28v4h-28zM48 48h272v4h-272zM0 52h4v4h-4zM8 52h4v4h-4zM16 52h4v4h-4zM24 52h4v4h-4zM32 52h4v4h-4zM40 52h4v4h-4zM48 52h4v4h-4zM56 52h4v4h-4zM64 52h4v4h-4zM72 52h4v4h-4zM80 52h4v4h-4zM88 52h4v4h-4zM96 52h4v4h-4zM104 52h4v4h-4zM112 52h4v4h-4zM120 52h4v4h-4zM128 52h4v4h-4zM136 52h4v4h-4zM144 52h4v4h-4zM152 52h4v4h-4zM160 52h4v4h-4zM168 52h4v4h-4zM176 52h4v4h-4zM184 52h4v4h-4zM192 52h4v4h-4zM200 52h4v4h-4zM208 52h4v4h-4zM216 52h4v4h-4zM224 52h4v4h-4zM232 52h4v4h-4zM240 52h4v4h-4zM248 52h4v4h-4zM256 52h4v4h-4zM264 52h4v4h-4zM272 52h4v4h-4zM280 52h4v4h-4zM288 52h4v4h-4zM296 52h4v4h-4zM304 52h4v4h-4zM312 52h4v4h-4z"/>
        <path fill="#a5c9e8" d="M16 32h4v4h-4zM56 32h4v4h-4zM16 36h12v4h-12zM48 36h12v4h-12zM16 40h16v4h-16zM44 40h16v4h-16zM20 44h36v4h-36zM28 48h20v4h-20z"/>
        <path fill="#88c0f2" d="M4 52h4v4h-4zM12 52h4v4h-4zM20 52h4v4h-4zM28 52h4v4h-4zM36 52h4v4h-4zM44 52h4v4h-4zM52 52h4v4h-4zM60 52h4v4h-4zM68 52h4v4h-4zM76 52h4v4h-4zM84 52h4v4h-4zM92 52h4v4h-4zM100 52h4v4h-4zM108 52h4v4h-4zM116 52h4v4h-4zM124 52h4v4h-4zM132 52h4v4h-4zM140 52h4v4h-4zM148 52h4v4h-4zM156 52h4v4h-4zM164 52h4v4h-4zM172 52h4v4h-4zM180 52h4v4h-4zM188 52h4v4h-4zM196 52h4v4h-4zM204 52h4v4h-4zM212 52h4v4h-4zM220 52h4v4h-4zM228 52h4v4h-4zM236 52h4v4h-4zM244 52h4v4h-4zM252 52h4v4h-4zM260 52h4v4h-4zM268 52h4v4h-4zM276 52h4v4h-4zM284 52h4v4h-4zM292 52h4v4h-4zM300 52h4v4h-4zM308 52h4v4h-4zM316 52h4v4h-4zM0 56h320v4h-320zM0 60h320v4h-320zM0 64h320v4h-320zM0 68h320v4h-320z"/>
        <path fill="#9ecff5" d="M0 72h320v4h-320zM0 76h320v4h-320zM0 80h320v4h-320zM0 84h320v4h-320zM4 88h4v4h-4zM20 88h4v4h-4zM36 88h4v4h-4zM52 88h4v4h-4zM68 88h4v4h-4zM84 88h4v4h-4zM100 88h4v4h-4zM116 88h4v4h-4zM132 88h4v4h-4zM148 88h4v4h-4zM164 88h4v4h-4zM180 88h4v4h-4zM196 88h4v4h-4zM212 88h4v4h-4zM228 88h4v4h-4zM244 88h4v4h-4zM260 88h4v4h-4zM276 88h4v4h-4zM292 88h4v4h-4zM308 88h4v4h-4z"/>
        <path fill="#b6dcf6" d="M0 88h4v4h-4zM8 88h12v4h-12zM24 88h12v4h-12zM40 88h12v4h-12zM56 88h12v4h-12zM72 88h12v4h-12zM88 88h12v4h-12zM104 88h12v4h-12zM120 88h12v4h-12zM136 88h12v4h-12zM152 88h12v4h-12zM168 88h12v4h-12zM184 88h12v4h-12zM200 88h12v4h-12zM216 88h12v4h-12zM232 88h12v4h-12zM248 88h12v4h-12zM264 88h12v4h-12zM280 88h12v4h-12zM296 88h12v4h-12zM312 88h8v4h-8zM0 92h320v4h-320zM0 96h320v4h-320zM0 100h320v4h-320zM4 104h4v4h-4zM12 104h4v4h-4zM20 104h4v4h-4zM28 104h4v4h-4zM36 104h4v4h-4zM44 104h4v4h-4zM52 104h4v4h-4zM60 104h4v4h-4zM68 104h4v4h-4zM76 104h4v4h-4zM84 104h4v4h-4zM92 104h4v4h-4zM100 104h4v4h-4zM108 104h4v4h-4zM116 104h4v4h-4zM124 104h4v4h-4zM132 104h4v4h-4zM140 104h4v4h-4zM148 104h4v4h-4zM156 104h4v4h-4zM164 104h4v4h-4zM172 104h4v4h-4zM180 104h4v4h-4zM188 104h4v4h-4zM196 104h4v4h-4zM204 104h4v4h-4zM212 104h4v4h-4zM220 104h4v4h-4zM228 104h4v4h-4zM236 104h4v4h-4zM244 104h4v4h-4zM252 104h4v4h-4zM260 104h4v4h-4zM268 104h4v4h-4zM276 104h4v4h-4zM284 104h4v4h-4zM292 104h4v4h-4zM300 104h4v4h-4zM308 104h4v4h-4zM316 104h4v4h-4z"/>
        <path fill="#cde6f5" d="M0 104h4v4h-4zM8 104h4v4h-4zM16 104h4v4h-4zM24 104h4v4h-4zM32 104h4v4h-4zM40 104h4v4h-4zM48 104h4v4h-4zM56 104h4v4h-4zM64 104h4v4h-4zM72 104h4v4h-4zM80 104h4v4h-4zM88 104h4v4h-4zM96 104h4v4h-4zM104 104h4v4h-4zM112 104h4v4h-4zM120 104h4v4h-4zM128 104h4v4h-4zM136 104h4v4h-4zM144 104h4v4h-4zM152 104h4v4h-4zM160 104h4v4h-4zM168 104h4v4h-4zM176 104h4v4h-4zM184 104h4v4h-4zM192 104h4v4h-4zM200 104h4v4h-4zM208 104h4v4h-4zM216 104h4v4h-4zM224 104h4v4h-4zM232 104h4v4h-4zM240 104h4v4h-4zM248 104h4v4h-4zM256 104h4v4h-4zM264 104h4v4h-4zM272 104h4v4h-4zM280 104h4v4h-4zM288 104h4v4h-4zM296 104h4v4h-4zM304 104h4v4h-4zM312 104h4v4h-4zM0 108h320v4h-320zM0 112h320v4h-320zM0 116h320v4h-320zM0 120h320v4h-320zM0 124h4v4h-4zM8 124h4v4h-4zM16 124h4v4h-4zM24 124h4v4h-4zM32 124h4v4h-4zM40 124h4v4h-4zM48 124h4v4h-4zM56 124h4v4h-4zM64 124h4v4h-4zM72 124h4v4h-4zM80 124h4v4h-4zM88 124h4v4h-4zM96 124h4v4h-4zM104 124h4v4h-4zM112 124h4v4h-4zM120 124h4v4h-4zM128 124h4v4h-4zM136 124h4v4h-4zM144 124h4v4h-4zM152 124h4v4h-4zM160 124h4v4h-4zM168 124h4v4h-4zM176 124h4v4h-4zM184 124h4v4h-4zM192 124h4v4h-4zM200 124h4v4h-4zM208 124h4v4h-4zM216 124h4v4h-4zM224 124h4v4h-4zM232 124h4v4h-4zM240 124h4v4h-4zM248 124h4v4h-4zM256 124h4v4h-4zM264 124h4v4h-4zM272 124h4v4h-4zM280 124h4v4h-4zM288 124h4v4h-4zM296 124h4v4h-4zM304 124h4v4h-4zM312 124h4v4h-4z"/>
        <path fill="#e2eaf2" d="M4 124h4v4h-4zM12 124h4v4h-4zM20 124h4v4h-4zM28 124h4v4h-4zM36 124h4v4h-4zM44 124h4v4h-4zM52 124h4v4h-4zM60 124h4v4h-4zM68 124h4v4h-4zM76 124h4v4h-4zM84 124h4v4h-4zM92 124h4v4h-4zM100 124h4v4h-4zM108 124h4v4h-4zM116 124h4v4h-4zM124 124h4v4h-4zM132 124h4v4h-4zM140 124h4v4h-4zM148 124h4v4h-4zM156 124h4v4h-4zM164 124h4v4h-4zM172 124h4v4h-4zM180 124h4v4h-4zM188 124h4v4h-4zM196 124h4v4h-4zM204 124h4v4h-4zM212 124h4v4h-4zM220 124h4v4h-4zM228 124h4v4h-4zM236 124h4v4h-4zM244 124h4v4h-4zM252 124h4v4h-4zM260 124h4v4h-4zM268 124h4v4h-4zM276 124h4v4h-4zM284 124h4v4h-4zM292 124h4v4h-4zM300 124h4v4h-4zM308 124h4v4h-4zM316 124h4v4h-4zM0 128h320v4h-320zM0 132h320v4h-320zM0 136h320v4h-320zM0 140h28v4h-28zM88 140h232v4h-232z"/>
        <path fill="#a4d08a" d="M28 140h60v4h-60zM4 144h24v4h-24zM88 144h12v4h-12zM0 148h4v4h-4zM100 148h16v4h-16zM304 148h16v4h-16zM116 152h24v4h-24zM292 152h12v4h-12zM140 156h84v4h-84zM276 156h16v4h-16zM224 160h52v4h-52z"/>
        <path fill="#f2e6e6" d="M0 144h4v4h-4zM100 144h220v4h-220zM116 148h188v4h-188zM140 152h152v4h-152zM224 156h52v4h-52z"/>
        <path fill="#86b86e" d="M28 144h60v4h-60zM4 148h96v4h-96zM0 152h116v4h-116zM304 152h16v4h-16zM0 156h140v4h-140zM292 156h28v4h-28zM0 160h224v4h-224zM276 160h44v4h-44zM0 164h144v4h-144zM212 164h76v4h-76zM308 164h12v4h-12zM0 168h116v4h-116z"/>
        <path fill="#8fcf5e" d="M144 164h68v4h-68zM288 164h20v4h-20zM116 168h28v4h-28zM212 168h76v4h-76zM308 168h12v4h-12zM0 172h116v4h-116z"/>
        <path fill="#6fb447" d="M144 168h68v4h-68zM288 168h20v4h-20zM116 172h204v4h-204zM0 176h52v4h-52zM56 176h40v4h-40zM100 176h44v4h-44zM212 176h28v4h-28zM244 176h44v4h-44zM308 176h12v4h-12zM0 180h8v4h-8zM16 180h32v4h-32zM60 180h16v4h-16zM80 180h12v4h-12zM104 180h8v4h-8z"/>
        <path fill="#5e9f3c" d="M144 176h68v4h-68zM288 176h20v4h-20zM116 180h64v4h-64zM184 180h12v4h-12zM200 180h4v4h-4zM208 180h4v4h-4zM216 180h4v4h-4zM224 180h12v4h-12zM248 180h72v4h-72zM0 184h12v4h-12zM28 184h16v4h-16zM64 184h8v4h-8zM84 184h12v4h-12zM100 184h8v4h-8zM120 184h56v4h-56zM188 184h4v4h-4zM228 184h12v4h-12zM244 184h76v4h-76zM0 188h20v4h-20zM32 188h16v4h-16zM52 188h16v4h-16zM72 188h4v4h-4zM80 188h8v4h-8zM92 188h20v4h-20zM116 188h64v4h-64zM184 188h12v4h-12zM200 188h4v4h-4zM208 188h4v4h-4zM216 188h4v4h-4zM224 188h8v4h-8zM236 188h20v4h-20zM264 188h56v4h-56zM0 192h24v4h-24zM28 192h36v4h-36zM76 192h8v4h-8zM96 192h132v4h-132zM248 192h72v4h-72zM0 196h68v4h-68zM72 196h16v4h-16zM92 196h140v4h-140zM236 196h84v4h-84z"/>
        <path fill="#ffd94a" d="M8 180h8v4h-8zM12 184h12v4h-12zM56 184h8v4h-8zM256 188h8v4h-8zM240 192h8v4h-8z"/>
        <path fill="#f5c02c" d="M52 180h4v4h-4zM96 180h4v4h-4zM240 180h4v4h-4zM48 184h4v4h-4zM76 184h4v4h-4zM112 184h4v4h-4zM180 184h4v4h-4zM196 184h4v4h-4zM204 184h4v4h-4zM212 184h4v4h-4zM220 184h4v4h-4zM24 188h4v4h-4zM68 192h4v4h-4zM88 192h4v4h-4zM232 192h4v4h-4z"/>
        <path fill="#e2eaee" d="M52 184h4v4h-4zM96 184h4v4h-4zM240 184h4v4h-4zM48 188h4v4h-4zM76 188h4v4h-4zM112 188h4v4h-4zM180 188h4v4h-4zM196 188h4v4h-4zM204 188h4v4h-4zM212 188h4v4h-4zM220 188h4v4h-4zM24 192h4v4h-4zM68 196h4v4h-4zM88 196h4v4h-4zM232 196h4v4h-4z"/>
      </g>
      <!-- tilted about its own centre, leaving the meadow showing around it -->
      <g transform="translate(160 102) rotate(-8) scale(1.0) translate(-152 -102)">
        <!-- tag body -->
        <g filter="url(#wl-shadow)">
          <path d="M74 50 L250 50 Q270 50 270 72 L270 132 Q270 154 250 154 L74 154 L34 102 Z" fill="#ffffff" stroke="#3a3632" stroke-width="1.8" stroke-linejoin="round"/>
        </g>
        <!-- punch hole -->
        <circle cx="60" cy="102" r="11" fill="#b6dcf6"/>
        <circle cx="60" cy="102" r="11" fill="none" stroke="#3a3632" stroke-width="1.5"/>
        <!-- sparkle accent -->
        <g transform="translate(256,62) scale(0.95)"><path d="M0,-9 L2.4,-2.6 L9,-2.6 L3.6,1.3 L5.6,8 L0,3.6 L-5.6,8 L-3.6,1.3 L-9,-2.6 L-2.4,-2.6 Z" fill="#ffd94a" stroke="#3a3632" stroke-width="2" stroke-linejoin="round" paint-order="stroke"/></g>
        <!-- the word, in the app's Fraunces italic display face -->
        <text x="172" y="125" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="700" font-style="italic" font-size="66" fill="#3f7d5a" stroke="#3a3632" stroke-width="3" stroke-linejoin="round" paint-order="stroke">wish</text>
      </g>
    </svg>`,

  /* Meccha Chameleon — "FIND MECCHA" painted onto the blank white figure the
     way the game paints him: the letters are clipped to his silhouette and
     multiplied over his own shading, so they wrap his curves and fall off his
     edges. Anton display face, MECCHA in the title's letter colours, on black. */
  chameleon: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <!-- turns the render's alpha into solid white, for a silhouette mask -->
        <filter id="mc-solid" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/>
        </filter>
        <!-- The real 3D figure (pose 2), exported straight from the game's own
             renderer, laid on its side across the tile. Square box centred on
             the tile so the rotation can't clip it; 270° puts his head left. -->
        <g id="mc-fig" transform="rotate(270 160 100)">
          <image href="images/meccha-pose2.png?v=2" x="-5" y="-65" width="330" height="330"
                 preserveAspectRatio="xMidYMid meet"/>
        </g>
        <!-- brush look: wobble the stroke edges, then scratch bristle streaks
             out of the paint so it reads as dry-brushed, not typed -->
        <filter id="mc-brush" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="3" result="wob"/>
          <feDisplacementMap in="SourceGraphic" in2="wob" scale="4" xChannelSelector="R" yChannelSelector="G" result="paint"/>
          <feTurbulence type="fractalNoise" baseFrequency="0.25 1.1" numOctaves="2" seed="8" result="bristle"/>
          <feColorMatrix in="bristle" type="matrix" result="holes"
                         values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.8 1.95"/>
          <feComposite in="paint" in2="holes" operator="in"/>
        </filter>
        <mask id="mc-body" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="200">
          <use href="#mc-fig" filter="url(#mc-solid)"/>
        </mask>
      </defs>
      <rect width="320" height="200" fill="#000000"/>
      <use href="#mc-fig"/>
      <!-- the paint: only lands on him, and his shading shows through it -->
      <g mask="url(#mc-body)" style="mix-blend-mode:multiply" opacity="0.94">
        <!-- hand-drawn brush letters: wobbly strokes with dry-brush edges,
             FIND on his top band and MECCHA stacked under it -->
        <g filter="url(#mc-brush)" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <g stroke="#e23b2e" stroke-width="7" transform="translate(0 3)">
            <path d="M121,55 Q112,54 104,56 Q103,67 104,77 M105,66 Q111,65 117,67"/>
            <path d="M131,55 Q130,66 132,77"/>
            <path d="M142,77 Q141,65 143,55 Q151,66 159,77 Q158,65 160,54"/>
            <path d="M171,55 Q170,66 172,77 Q190,78 192,66 Q190,54 171,55"/>
          </g>
          <!-- six different colours picked from across the game's MECCHA
               CHAMELEON title, none repeated -->
          <g stroke-width="11">
            <path stroke="#a8e10c" d="M92,146 Q93,116 96,88 Q101,108 107,124 Q112,104 118,87 Q121,116 122,147"/>
            <path stroke="#8b45d6" d="M153,89 Q141,86 131,90 Q129,117 130,145 Q142,147 155,143 M131,116 Q141,114 149,117"/>
            <path stroke="#ff8a1f" d="M190,97 Q183,86 172,88 Q160,93 161,117 Q161,144 175,146 Q186,146 191,136"/>
            <path stroke="#58c4f0" d="M226,96 Q216,87 207,89 Q196,94 196,119 Q197,143 210,146 Q220,145 226,137"/>
            <path stroke="#e5189c" d="M234,87 Q232,117 233,147 M261,88 Q262,117 262,146 M234,118 Q248,114 261,117"/>
            <path stroke="#ffd21f" d="M269,147 Q276,117 283,87 Q292,117 301,145 M274,128 Q285,125 295,128"/>
          </g>
        </g>
      </g>
    </svg>`,

  /* Keyboard — a bed of keycaps with a couple of accent keys. */
  keyboard: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="kb-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#30303a"/>
          <stop offset="1" stop-color="#16161b"/>
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#kb-bg)"/>
      <g fill="#ececf1">
        <rect x="19" y="34" width="30" height="34" rx="6"/><rect x="55" y="34" width="30" height="34" rx="6"/><rect x="91" y="34" width="30" height="34" rx="6"/><rect x="127" y="34" width="30" height="34" rx="6"/><rect x="163" y="34" width="30" height="34" rx="6"/><rect x="199" y="34" width="30" height="34" rx="6"/><rect x="235" y="34" width="30" height="34" rx="6"/><rect x="271" y="34" width="30" height="34" rx="6"/>
        <rect x="19" y="76" width="30" height="34" rx="6"/><rect x="55" y="76" width="30" height="34" rx="6"/><rect x="127" y="76" width="30" height="34" rx="6"/><rect x="163" y="76" width="30" height="34" rx="6"/><rect x="199" y="76" width="30" height="34" rx="6"/><rect x="235" y="76" width="30" height="34" rx="6"/><rect x="271" y="76" width="30" height="34" rx="6"/>
        <rect x="19" y="118" width="30" height="34" rx="6"/><rect x="55" y="118" width="30" height="34" rx="6"/><rect x="91" y="118" width="30" height="34" rx="6"/><rect x="127" y="118" width="30" height="34" rx="6"/><rect x="163" y="118" width="30" height="34" rx="6"/><rect x="271" y="118" width="30" height="34" rx="6"/>
      </g>
      <rect x="91" y="76" width="30" height="34" rx="6" fill="#8fb4f2"/>
      <rect x="199" y="118" width="66" height="34" rx="6" fill="#e2a1a1"/>
      <rect x="80" y="160" width="160" height="26" rx="6" fill="#d7d7df"/>
    </svg>`,

  /* White Canvas — a wall already covered in random pixels, with a clean white
     patch where the word itself is spelled in a diagonal rainbow sweep, all in
     the canvas's real palette colours. */
  'white-canvas': `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <rect width="320" height="200" fill="#ffffff"/>
      <g shape-rendering="crispEdges">
        <path fill="#fb0000" d="M24 -1h7v7h-7zM73 -1h7v7h-7zM101 -1h7v7h-7zM164 -1h7v7h-7zM220 -1h7v7h-7zM248 -1h7v7h-7zM262 -1h7v7h-7zM115 6h7v7h-7zM87 13h7v7h-7zM269 13h7v7h-7zM45 20h7v7h-7zM94 20h7v7h-7zM38 27h7v7h-7zM87 27h7v7h-7zM199 27h7v7h-7zM318 27h7v7h-7zM52 34h7v7h-7zM66 34h7v7h-7zM115 34h7v7h-7zM17 41h7v7h-7zM73 41h7v7h-7zM38 48h7v7h-7zM45 48h7v7h-7zM241 48h7v7h-7zM164 55h7v7h-7zM297 55h7v7h-7zM304 55h7v7h-7zM297 69h7v7h-7zM10 83h7v7h-7zM318 97h7v7h-7zM304 104h7v7h-7zM-4 118h7v7h-7zM297 125h7v7h-7zM-4 132h7v7h-7zM311 132h7v7h-7zM241 146h7v7h-7zM283 146h7v7h-7zM73 153h7v7h-7zM248 153h7v7h-7zM304 153h7v7h-7zM73 160h7v7h-7zM136 160h7v7h-7zM185 160h7v7h-7zM311 160h7v7h-7zM-4 167h7v7h-7zM3 167h7v7h-7zM10 167h7v7h-7zM262 167h7v7h-7zM283 167h7v7h-7zM10 174h7v7h-7zM101 174h7v7h-7zM143 174h7v7h-7zM192 174h7v7h-7zM234 174h7v7h-7zM318 174h7v7h-7zM45 181h7v7h-7zM59 181h7v7h-7zM255 181h7v7h-7zM73 188h7v7h-7zM157 188h7v7h-7zM164 188h7v7h-7zM227 188h7v7h-7zM241 188h7v7h-7zM290 188h7v7h-7zM227 195h7v7h-7z"/>
        <path fill="#ff4400" d="M31 -1h7v7h-7zM52 -1h7v7h-7zM108 -1h7v7h-7zM129 -1h7v7h-7zM143 -1h7v7h-7zM185 -1h7v7h-7zM318 -1h7v7h-7zM38 6h7v7h-7zM80 6h7v7h-7zM101 6h7v7h-7zM262 6h7v7h-7zM10 13h7v7h-7zM17 13h7v7h-7zM101 13h7v7h-7zM213 13h7v7h-7zM227 13h7v7h-7zM262 13h7v7h-7zM80 20h7v7h-7zM178 20h7v7h-7zM-4 27h7v7h-7zM290 27h7v7h-7zM3 34h7v7h-7zM31 34h7v7h-7zM59 34h7v7h-7zM94 34h7v7h-7zM122 34h7v7h-7zM206 34h7v7h-7zM213 34h7v7h-7zM262 34h7v7h-7zM276 34h7v7h-7zM115 41h7v7h-7zM150 48h7v7h-7zM164 48h7v7h-7zM290 48h7v7h-7zM311 48h7v7h-7zM80 55h7v7h-7zM129 55h7v7h-7zM3 62h7v7h-7zM311 111h7v7h-7zM3 125h7v7h-7zM10 132h7v7h-7zM10 139h7v7h-7zM227 139h7v7h-7zM255 139h7v7h-7zM283 139h7v7h-7zM318 139h7v7h-7zM94 146h7v7h-7zM220 146h7v7h-7zM3 153h7v7h-7zM10 153h7v7h-7zM45 153h7v7h-7zM52 153h7v7h-7zM234 153h7v7h-7zM290 153h7v7h-7zM318 153h7v7h-7zM10 160h7v7h-7zM38 160h7v7h-7zM59 160h7v7h-7zM164 160h7v7h-7zM80 167h7v7h-7zM290 167h7v7h-7zM17 174h7v7h-7zM255 174h7v7h-7zM-4 181h7v7h-7zM17 181h7v7h-7zM94 181h7v7h-7zM150 188h7v7h-7zM192 188h7v7h-7zM311 188h7v7h-7zM24 195h7v7h-7zM45 195h7v7h-7zM87 195h7v7h-7zM185 195h7v7h-7zM262 195h7v7h-7z"/>
        <path fill="#ffaf0d" d="M3 -1h7v7h-7zM283 -1h7v7h-7zM304 -1h7v7h-7zM31 6h7v7h-7zM234 6h7v7h-7zM38 13h7v7h-7zM59 13h7v7h-7zM66 20h7v7h-7zM122 20h7v7h-7zM185 20h7v7h-7zM227 20h7v7h-7zM318 20h7v7h-7zM3 27h7v7h-7zM10 27h7v7h-7zM66 27h7v7h-7zM94 27h7v7h-7zM143 27h7v7h-7zM24 34h7v7h-7zM80 34h7v7h-7zM157 34h7v7h-7zM269 34h7v7h-7zM3 41h7v7h-7zM45 41h7v7h-7zM164 41h7v7h-7zM45 55h7v7h-7zM143 55h7v7h-7zM150 55h7v7h-7zM157 55h7v7h-7zM171 55h7v7h-7zM213 55h7v7h-7zM269 55h7v7h-7zM290 55h7v7h-7zM304 62h7v7h-7zM3 83h7v7h-7zM10 97h7v7h-7zM297 97h7v7h-7zM17 104h7v7h-7zM-4 111h7v7h-7zM3 111h7v7h-7zM10 111h7v7h-7zM213 139h7v7h-7zM10 146h7v7h-7zM45 146h7v7h-7zM66 146h7v7h-7zM122 146h7v7h-7zM150 146h7v7h-7zM94 153h7v7h-7zM115 153h7v7h-7zM178 153h7v7h-7zM269 153h7v7h-7zM129 160h7v7h-7zM171 160h7v7h-7zM192 160h7v7h-7zM283 160h7v7h-7zM241 167h7v7h-7zM276 167h7v7h-7zM3 174h7v7h-7zM115 174h7v7h-7zM122 174h7v7h-7zM227 174h7v7h-7zM24 181h7v7h-7zM129 181h7v7h-7zM213 181h7v7h-7zM248 181h7v7h-7zM10 188h7v7h-7zM171 188h7v7h-7zM276 195h7v7h-7z"/>
        <path fill="#ffde00" d="M94 -1h7v7h-7zM136 -1h7v7h-7zM192 -1h7v7h-7zM255 -1h7v7h-7zM66 6h7v7h-7zM129 6h7v7h-7zM220 6h7v7h-7zM255 6h7v7h-7zM101 20h7v7h-7zM136 20h7v7h-7zM311 20h7v7h-7zM17 27h7v7h-7zM31 27h7v7h-7zM-4 34h7v7h-7zM10 34h7v7h-7zM136 34h7v7h-7zM24 41h7v7h-7zM185 41h7v7h-7zM234 41h7v7h-7zM276 41h7v7h-7zM290 41h7v7h-7zM-4 48h7v7h-7zM3 48h7v7h-7zM80 48h7v7h-7zM157 48h7v7h-7zM171 48h7v7h-7zM185 48h7v7h-7zM199 48h7v7h-7zM24 55h7v7h-7zM-4 69h7v7h-7zM17 69h7v7h-7zM311 69h7v7h-7zM3 76h7v7h-7zM304 125h7v7h-7zM311 125h7v7h-7zM59 139h7v7h-7zM122 139h7v7h-7zM192 139h7v7h-7zM269 139h7v7h-7zM290 139h7v7h-7zM80 146h7v7h-7zM143 146h7v7h-7zM199 146h7v7h-7zM31 153h7v7h-7zM31 160h7v7h-7zM157 160h7v7h-7zM199 160h7v7h-7zM248 160h7v7h-7zM38 167h7v7h-7zM59 167h7v7h-7zM178 167h7v7h-7zM185 167h7v7h-7zM199 167h7v7h-7zM80 174h7v7h-7zM185 174h7v7h-7zM213 174h7v7h-7zM290 174h7v7h-7zM297 174h7v7h-7zM87 181h7v7h-7zM143 188h7v7h-7zM269 188h7v7h-7zM108 195h7v7h-7zM129 195h7v7h-7zM136 195h7v7h-7zM255 195h7v7h-7z"/>
        <path fill="#bbff00" d="M290 -1h7v7h-7zM3 6h7v7h-7zM213 6h7v7h-7zM276 6h7v7h-7zM-4 13h7v7h-7zM234 13h7v7h-7zM290 13h7v7h-7zM3 20h7v7h-7zM115 20h7v7h-7zM213 20h7v7h-7zM262 20h7v7h-7zM73 27h7v7h-7zM80 27h7v7h-7zM171 34h7v7h-7zM255 34h7v7h-7zM304 34h7v7h-7zM94 41h7v7h-7zM136 41h7v7h-7zM59 48h7v7h-7zM73 48h7v7h-7zM304 69h7v7h-7zM318 69h7v7h-7zM304 76h7v7h-7zM318 125h7v7h-7zM73 139h7v7h-7zM164 139h7v7h-7zM304 139h7v7h-7zM52 146h7v7h-7zM318 146h7v7h-7zM59 153h7v7h-7zM66 153h7v7h-7zM101 153h7v7h-7zM164 153h7v7h-7zM241 153h7v7h-7zM297 153h7v7h-7zM3 160h7v7h-7zM45 160h7v7h-7zM115 160h7v7h-7zM178 160h7v7h-7zM213 160h7v7h-7zM227 160h7v7h-7zM255 160h7v7h-7zM290 160h7v7h-7zM318 160h7v7h-7zM164 167h7v7h-7zM318 167h7v7h-7zM66 174h7v7h-7zM94 174h7v7h-7zM129 174h7v7h-7zM150 174h7v7h-7zM206 174h7v7h-7zM269 174h7v7h-7zM3 181h7v7h-7zM66 181h7v7h-7zM73 181h7v7h-7zM220 181h7v7h-7zM283 188h7v7h-7zM73 195h7v7h-7zM101 195h7v7h-7zM213 195h7v7h-7zM290 195h7v7h-7zM318 195h7v7h-7z"/>
        <path fill="#62d42d" d="M-4 -1h7v7h-7zM59 -1h7v7h-7zM73 6h7v7h-7zM171 6h7v7h-7zM206 6h7v7h-7zM304 6h7v7h-7zM52 13h7v7h-7zM150 13h7v7h-7zM157 13h7v7h-7zM171 13h7v7h-7zM38 20h7v7h-7zM59 20h7v7h-7zM283 20h7v7h-7zM115 27h7v7h-7zM136 27h7v7h-7zM38 34h7v7h-7zM101 34h7v7h-7zM178 34h7v7h-7zM192 34h7v7h-7zM290 34h7v7h-7zM38 41h7v7h-7zM150 41h7v7h-7zM171 41h7v7h-7zM220 41h7v7h-7zM24 48h7v7h-7zM101 48h7v7h-7zM136 48h7v7h-7zM143 48h7v7h-7zM192 48h7v7h-7zM269 48h7v7h-7zM73 55h7v7h-7zM262 55h7v7h-7zM297 76h7v7h-7zM304 83h7v7h-7zM3 118h7v7h-7zM24 139h7v7h-7zM248 139h7v7h-7zM38 146h7v7h-7zM185 146h7v7h-7zM206 146h7v7h-7zM213 146h7v7h-7zM234 146h7v7h-7zM248 146h7v7h-7zM297 146h7v7h-7zM227 153h7v7h-7zM80 160h7v7h-7zM297 160h7v7h-7zM192 167h7v7h-7zM255 167h7v7h-7zM157 174h7v7h-7zM164 174h7v7h-7zM178 174h7v7h-7zM220 174h7v7h-7zM241 174h7v7h-7zM192 181h7v7h-7zM185 188h7v7h-7zM283 195h7v7h-7z"/>
        <path fill="#075327" d="M10 -1h7v7h-7zM115 -1h7v7h-7zM122 -1h7v7h-7zM157 -1h7v7h-7zM241 -1h7v7h-7zM297 -1h7v7h-7zM157 6h7v7h-7zM31 13h7v7h-7zM80 13h7v7h-7zM17 20h7v7h-7zM143 20h7v7h-7zM150 20h7v7h-7zM199 20h7v7h-7zM241 20h7v7h-7zM276 20h7v7h-7zM304 20h7v7h-7zM101 27h7v7h-7zM262 27h7v7h-7zM269 27h7v7h-7zM276 27h7v7h-7zM283 27h7v7h-7zM311 27h7v7h-7zM150 34h7v7h-7zM304 41h7v7h-7zM-4 55h7v7h-7zM52 55h7v7h-7zM101 55h7v7h-7zM115 55h7v7h-7zM311 62h7v7h-7zM318 76h7v7h-7zM304 90h7v7h-7zM220 139h7v7h-7zM234 139h7v7h-7zM276 139h7v7h-7zM101 146h7v7h-7zM164 146h7v7h-7zM178 146h7v7h-7zM192 146h7v7h-7zM290 146h7v7h-7zM129 153h7v7h-7zM171 153h7v7h-7zM276 153h7v7h-7zM94 160h7v7h-7zM108 167h7v7h-7zM150 167h7v7h-7zM248 167h7v7h-7zM-4 174h7v7h-7zM38 174h7v7h-7zM248 174h7v7h-7zM31 181h7v7h-7zM52 181h7v7h-7zM178 181h7v7h-7zM304 181h7v7h-7zM199 188h7v7h-7zM178 195h7v7h-7z"/>
        <path fill="#34dcd3" d="M136 6h7v7h-7zM178 6h7v7h-7zM199 6h7v7h-7zM290 6h7v7h-7zM318 6h7v7h-7zM73 13h7v7h-7zM185 13h7v7h-7zM206 13h7v7h-7zM241 13h7v7h-7zM-4 20h7v7h-7zM52 20h7v7h-7zM87 20h7v7h-7zM171 20h7v7h-7zM192 20h7v7h-7zM45 27h7v7h-7zM206 27h7v7h-7zM297 27h7v7h-7zM17 34h7v7h-7zM199 34h7v7h-7zM227 34h7v7h-7zM234 34h7v7h-7zM241 34h7v7h-7zM248 34h7v7h-7zM311 34h7v7h-7zM17 48h7v7h-7zM66 48h7v7h-7zM108 48h7v7h-7zM178 48h7v7h-7zM206 48h7v7h-7zM248 48h7v7h-7zM31 55h7v7h-7zM108 55h7v7h-7zM192 55h7v7h-7zM241 55h7v7h-7zM318 83h7v7h-7zM3 104h7v7h-7zM17 111h7v7h-7zM311 118h7v7h-7zM297 132h7v7h-7zM17 139h7v7h-7zM80 139h7v7h-7zM108 139h7v7h-7zM206 139h7v7h-7zM241 139h7v7h-7zM73 146h7v7h-7zM115 146h7v7h-7zM262 146h7v7h-7zM269 146h7v7h-7zM213 153h7v7h-7zM66 160h7v7h-7zM262 160h7v7h-7zM52 167h7v7h-7zM73 167h7v7h-7zM122 167h7v7h-7zM108 174h7v7h-7zM136 174h7v7h-7zM262 174h7v7h-7zM206 181h7v7h-7zM213 188h7v7h-7zM276 188h7v7h-7zM297 188h7v7h-7zM66 195h7v7h-7zM157 195h7v7h-7zM164 195h7v7h-7zM192 195h7v7h-7z"/>
        <path fill="#1caffd" d="M45 -1h7v7h-7zM87 -1h7v7h-7zM150 -1h7v7h-7zM269 -1h7v7h-7zM311 -1h7v7h-7zM10 6h7v7h-7zM87 6h7v7h-7zM150 6h7v7h-7zM283 6h7v7h-7zM24 13h7v7h-7zM115 13h7v7h-7zM206 20h7v7h-7zM255 20h7v7h-7zM108 27h7v7h-7zM164 27h7v7h-7zM255 27h7v7h-7zM87 34h7v7h-7zM10 41h7v7h-7zM31 41h7v7h-7zM59 41h7v7h-7zM87 41h7v7h-7zM143 41h7v7h-7zM192 41h7v7h-7zM199 41h7v7h-7zM213 41h7v7h-7zM10 48h7v7h-7zM276 55h7v7h-7zM283 55h7v7h-7zM10 62h7v7h-7zM-4 76h7v7h-7zM311 76h7v7h-7zM297 90h7v7h-7zM3 97h7v7h-7zM17 97h7v7h-7zM304 97h7v7h-7zM311 97h7v7h-7zM318 111h7v7h-7zM17 118h7v7h-7zM297 118h7v7h-7zM304 118h7v7h-7zM17 125h7v7h-7zM17 132h7v7h-7zM304 132h7v7h-7zM38 139h7v7h-7zM52 139h7v7h-7zM87 139h7v7h-7zM94 139h7v7h-7zM115 139h7v7h-7zM136 139h7v7h-7zM178 139h7v7h-7zM171 146h7v7h-7zM255 146h7v7h-7zM304 146h7v7h-7zM-4 153h7v7h-7zM185 153h7v7h-7zM199 153h7v7h-7zM87 160h7v7h-7zM143 160h7v7h-7zM234 160h7v7h-7zM269 160h7v7h-7zM24 167h7v7h-7zM31 167h7v7h-7zM45 167h7v7h-7zM129 167h7v7h-7zM157 167h7v7h-7zM52 174h7v7h-7zM171 174h7v7h-7zM276 174h7v7h-7zM304 174h7v7h-7zM108 181h7v7h-7zM290 181h7v7h-7zM3 188h7v7h-7zM24 188h7v7h-7zM38 188h7v7h-7zM220 188h7v7h-7zM255 188h7v7h-7zM3 195h7v7h-7zM17 195h7v7h-7zM38 195h7v7h-7z"/>
        <path fill="#003eff" d="M66 -1h7v7h-7zM178 -1h7v7h-7zM213 -1h7v7h-7zM227 -1h7v7h-7zM234 -1h7v7h-7zM-4 6h7v7h-7zM45 6h7v7h-7zM52 6h7v7h-7zM108 6h7v7h-7zM122 6h7v7h-7zM185 6h7v7h-7zM269 6h7v7h-7zM3 13h7v7h-7zM122 13h7v7h-7zM178 13h7v7h-7zM192 13h7v7h-7zM304 13h7v7h-7zM73 20h7v7h-7zM59 27h7v7h-7zM122 27h7v7h-7zM129 27h7v7h-7zM171 27h7v7h-7zM45 34h7v7h-7zM73 34h7v7h-7zM108 34h7v7h-7zM143 34h7v7h-7zM185 34h7v7h-7zM241 41h7v7h-7zM94 48h7v7h-7zM213 48h7v7h-7zM227 48h7v7h-7zM178 55h7v7h-7zM220 55h7v7h-7zM234 55h7v7h-7zM17 76h7v7h-7zM3 90h7v7h-7zM297 104h7v7h-7zM297 111h7v7h-7zM31 139h7v7h-7zM45 139h7v7h-7zM311 146h7v7h-7zM206 153h7v7h-7zM17 160h7v7h-7zM122 160h7v7h-7zM73 174h7v7h-7zM38 181h7v7h-7zM101 181h7v7h-7zM171 181h7v7h-7zM234 181h7v7h-7zM45 188h7v7h-7zM94 188h7v7h-7zM234 195h7v7h-7zM269 195h7v7h-7z"/>
        <path fill="#6400ff" d="M17 -1h7v7h-7zM199 -1h7v7h-7zM206 -1h7v7h-7zM24 6h7v7h-7zM59 6h7v7h-7zM143 6h7v7h-7zM94 13h7v7h-7zM255 13h7v7h-7zM297 13h7v7h-7zM311 13h7v7h-7zM31 20h7v7h-7zM290 20h7v7h-7zM24 27h7v7h-7zM178 27h7v7h-7zM185 27h7v7h-7zM241 27h7v7h-7zM304 27h7v7h-7zM164 34h7v7h-7zM101 41h7v7h-7zM227 41h7v7h-7zM262 48h7v7h-7zM283 48h7v7h-7zM304 48h7v7h-7zM66 55h7v7h-7zM206 55h7v7h-7zM248 55h7v7h-7zM-4 62h7v7h-7zM-4 90h7v7h-7zM10 118h7v7h-7zM262 139h7v7h-7zM297 139h7v7h-7zM24 146h7v7h-7zM31 146h7v7h-7zM129 146h7v7h-7zM150 153h7v7h-7zM311 153h7v7h-7zM220 160h7v7h-7zM276 160h7v7h-7zM87 167h7v7h-7zM101 167h7v7h-7zM115 167h7v7h-7zM234 167h7v7h-7zM297 167h7v7h-7zM24 174h7v7h-7zM59 174h7v7h-7zM283 174h7v7h-7zM80 181h7v7h-7zM136 181h7v7h-7zM241 181h7v7h-7zM297 181h7v7h-7zM87 188h7v7h-7zM122 188h7v7h-7zM136 188h7v7h-7zM178 188h7v7h-7zM234 188h7v7h-7zM248 188h7v7h-7zM262 188h7v7h-7zM31 195h7v7h-7zM150 195h7v7h-7zM206 195h7v7h-7zM241 195h7v7h-7zM248 195h7v7h-7zM297 195h7v7h-7z"/>
        <path fill="#ff00b7" d="M94 6h7v7h-7zM241 6h7v7h-7zM311 6h7v7h-7zM164 13h7v7h-7zM248 13h7v7h-7zM276 13h7v7h-7zM283 13h7v7h-7zM10 20h7v7h-7zM129 20h7v7h-7zM269 20h7v7h-7zM150 27h7v7h-7zM192 27h7v7h-7zM283 34h7v7h-7zM297 34h7v7h-7zM-4 41h7v7h-7zM52 41h7v7h-7zM122 41h7v7h-7zM311 41h7v7h-7zM31 48h7v7h-7zM87 48h7v7h-7zM129 48h7v7h-7zM10 55h7v7h-7zM94 55h7v7h-7zM122 55h7v7h-7zM136 55h7v7h-7zM318 55h7v7h-7zM17 62h7v7h-7zM297 83h7v7h-7zM304 111h7v7h-7zM66 139h7v7h-7zM129 139h7v7h-7zM17 146h7v7h-7zM87 146h7v7h-7zM157 146h7v7h-7zM227 146h7v7h-7zM276 146h7v7h-7zM220 153h7v7h-7zM262 153h7v7h-7zM150 160h7v7h-7zM17 167h7v7h-7zM171 167h7v7h-7zM220 167h7v7h-7zM227 167h7v7h-7zM304 167h7v7h-7zM87 174h7v7h-7zM150 181h7v7h-7zM199 181h7v7h-7zM227 181h7v7h-7zM276 181h7v7h-7zM311 181h7v7h-7zM318 181h7v7h-7zM115 188h7v7h-7zM129 188h7v7h-7zM318 188h7v7h-7zM52 195h7v7h-7zM59 195h7v7h-7zM115 195h7v7h-7zM143 195h7v7h-7zM304 195h7v7h-7zM311 195h7v7h-7z"/>
        <path fill="#ff8bf6" d="M164 6h7v7h-7zM227 6h7v7h-7zM248 6h7v7h-7zM45 13h7v7h-7zM108 13h7v7h-7zM129 13h7v7h-7zM199 13h7v7h-7zM108 20h7v7h-7zM227 27h7v7h-7zM248 27h7v7h-7zM80 41h7v7h-7zM178 41h7v7h-7zM206 41h7v7h-7zM248 41h7v7h-7zM255 41h7v7h-7zM262 41h7v7h-7zM283 41h7v7h-7zM318 41h7v7h-7zM52 48h7v7h-7zM115 48h7v7h-7zM276 48h7v7h-7zM3 55h7v7h-7zM17 55h7v7h-7zM59 55h7v7h-7zM87 55h7v7h-7zM199 55h7v7h-7zM311 55h7v7h-7zM10 76h7v7h-7zM10 104h7v7h-7zM311 104h7v7h-7zM318 104h7v7h-7zM318 118h7v7h-7zM-4 125h7v7h-7zM3 132h7v7h-7zM318 132h7v7h-7zM101 139h7v7h-7zM311 139h7v7h-7zM3 146h7v7h-7zM24 153h7v7h-7zM87 153h7v7h-7zM108 153h7v7h-7zM255 153h7v7h-7zM-4 160h7v7h-7zM241 160h7v7h-7zM304 160h7v7h-7zM311 174h7v7h-7zM122 181h7v7h-7zM157 181h7v7h-7zM185 181h7v7h-7zM-4 188h7v7h-7zM31 188h7v7h-7zM66 188h7v7h-7zM101 188h7v7h-7zM304 188h7v7h-7zM80 195h7v7h-7zM122 195h7v7h-7zM220 195h7v7h-7z"/>
        <path fill="#000000" d="M38 -1h7v7h-7zM171 -1h7v7h-7zM276 -1h7v7h-7zM17 6h7v7h-7zM143 13h7v7h-7zM220 13h7v7h-7zM318 13h7v7h-7zM164 20h7v7h-7zM234 20h7v7h-7zM248 20h7v7h-7zM52 27h7v7h-7zM157 27h7v7h-7zM220 27h7v7h-7zM234 27h7v7h-7zM129 34h7v7h-7zM220 34h7v7h-7zM318 34h7v7h-7zM108 41h7v7h-7zM129 41h7v7h-7zM269 41h7v7h-7zM297 41h7v7h-7zM234 48h7v7h-7zM297 48h7v7h-7zM227 55h7v7h-7zM318 62h7v7h-7zM3 69h7v7h-7zM10 69h7v7h-7zM-4 83h7v7h-7zM10 90h7v7h-7zM311 90h7v7h-7zM-4 104h7v7h-7zM199 139h7v7h-7zM136 146h7v7h-7zM122 153h7v7h-7zM136 153h7v7h-7zM157 153h7v7h-7zM24 160h7v7h-7zM52 160h7v7h-7zM94 167h7v7h-7zM136 167h7v7h-7zM206 167h7v7h-7zM269 167h7v7h-7zM31 174h7v7h-7zM45 174h7v7h-7zM10 181h7v7h-7zM115 181h7v7h-7zM262 181h7v7h-7zM269 181h7v7h-7zM52 188h7v7h-7zM59 188h7v7h-7zM80 188h7v7h-7zM206 188h7v7h-7zM94 195h7v7h-7zM171 195h7v7h-7z"/>
        <path fill="#898989" d="M80 -1h7v7h-7zM192 6h7v7h-7zM297 6h7v7h-7zM66 13h7v7h-7zM136 13h7v7h-7zM24 20h7v7h-7zM157 20h7v7h-7zM220 20h7v7h-7zM297 20h7v7h-7zM213 27h7v7h-7zM66 41h7v7h-7zM157 41h7v7h-7zM122 48h7v7h-7zM220 48h7v7h-7zM255 48h7v7h-7zM318 48h7v7h-7zM38 55h7v7h-7zM185 55h7v7h-7zM255 55h7v7h-7zM297 62h7v7h-7zM17 83h7v7h-7zM311 83h7v7h-7zM17 90h7v7h-7zM318 90h7v7h-7zM-4 97h7v7h-7zM10 125h7v7h-7zM-4 139h7v7h-7zM3 139h7v7h-7zM143 139h7v7h-7zM150 139h7v7h-7zM157 139h7v7h-7zM171 139h7v7h-7zM185 139h7v7h-7zM-4 146h7v7h-7zM59 146h7v7h-7zM108 146h7v7h-7zM17 153h7v7h-7zM38 153h7v7h-7zM80 153h7v7h-7zM143 153h7v7h-7zM192 153h7v7h-7zM283 153h7v7h-7zM101 160h7v7h-7zM108 160h7v7h-7zM206 160h7v7h-7zM66 167h7v7h-7zM143 167h7v7h-7zM213 167h7v7h-7zM311 167h7v7h-7zM199 174h7v7h-7zM143 181h7v7h-7zM164 181h7v7h-7zM283 181h7v7h-7zM17 188h7v7h-7zM108 188h7v7h-7zM-4 195h7v7h-7zM10 195h7v7h-7zM199 195h7v7h-7z"/>
        <rect x="24" y="62" width="273" height="77" fill="#ffffff"/>

        <rect x="45" y="76" width="7" height="7" fill="#fb0000"/>
        <rect x="52" y="76" width="7" height="7" fill="#fb0000"/>
        <rect x="59" y="76" width="7" height="7" fill="#fb0000"/>
        <rect x="38" y="83" width="7" height="7" fill="#fb0000"/>
        <rect x="66" y="83" width="7" height="7" fill="#ff4400"/>
        <rect x="38" y="90" width="7" height="7" fill="#fb0000"/>
        <rect x="38" y="97" width="7" height="7" fill="#fb0000"/>
        <rect x="38" y="104" width="7" height="7" fill="#ff4400"/>
        <rect x="38" y="111" width="7" height="7" fill="#ff4400"/>
        <rect x="66" y="111" width="7" height="7" fill="#ffaf0d"/>
        <rect x="45" y="118" width="7" height="7" fill="#ffaf0d"/>
        <rect x="52" y="118" width="7" height="7" fill="#ffaf0d"/>
        <rect x="59" y="118" width="7" height="7" fill="#ffaf0d"/>
        <rect x="87" y="76" width="7" height="7" fill="#ffaf0d"/>
        <rect x="94" y="76" width="7" height="7" fill="#ffaf0d"/>
        <rect x="101" y="76" width="7" height="7" fill="#ffaf0d"/>
        <rect x="80" y="83" width="7" height="7" fill="#ffaf0d"/>
        <rect x="108" y="83" width="7" height="7" fill="#ffde00"/>
        <rect x="80" y="90" width="7" height="7" fill="#ffaf0d"/>
        <rect x="108" y="90" width="7" height="7" fill="#ffde00"/>
        <rect x="80" y="97" width="7" height="7" fill="#ffaf0d"/>
        <rect x="87" y="97" width="7" height="7" fill="#ffaf0d"/>
        <rect x="94" y="97" width="7" height="7" fill="#ffde00"/>
        <rect x="101" y="97" width="7" height="7" fill="#ffde00"/>
        <rect x="108" y="97" width="7" height="7" fill="#ffde00"/>
        <rect x="80" y="104" width="7" height="7" fill="#ffaf0d"/>
        <rect x="108" y="104" width="7" height="7" fill="#bbff00"/>
        <rect x="80" y="111" width="7" height="7" fill="#ffde00"/>
        <rect x="108" y="111" width="7" height="7" fill="#bbff00"/>
        <rect x="80" y="118" width="7" height="7" fill="#ffde00"/>
        <rect x="108" y="118" width="7" height="7" fill="#bbff00"/>
        <rect x="122" y="76" width="7" height="7" fill="#ffde00"/>
        <rect x="150" y="76" width="7" height="7" fill="#bbff00"/>
        <rect x="122" y="83" width="7" height="7" fill="#ffde00"/>
        <rect x="129" y="83" width="7" height="7" fill="#bbff00"/>
        <rect x="150" y="83" width="7" height="7" fill="#bbff00"/>
        <rect x="122" y="90" width="7" height="7" fill="#bbff00"/>
        <rect x="136" y="90" width="7" height="7" fill="#bbff00"/>
        <rect x="150" y="90" width="7" height="7" fill="#62d42d"/>
        <rect x="122" y="97" width="7" height="7" fill="#bbff00"/>
        <rect x="143" y="97" width="7" height="7" fill="#62d42d"/>
        <rect x="150" y="97" width="7" height="7" fill="#62d42d"/>
        <rect x="122" y="104" width="7" height="7" fill="#bbff00"/>
        <rect x="150" y="104" width="7" height="7" fill="#62d42d"/>
        <rect x="122" y="111" width="7" height="7" fill="#bbff00"/>
        <rect x="150" y="111" width="7" height="7" fill="#34dcd3"/>
        <rect x="122" y="118" width="7" height="7" fill="#62d42d"/>
        <rect x="150" y="118" width="7" height="7" fill="#34dcd3"/>
        <rect x="164" y="76" width="7" height="7" fill="#62d42d"/>
        <rect x="192" y="76" width="7" height="7" fill="#34dcd3"/>
        <rect x="164" y="83" width="7" height="7" fill="#62d42d"/>
        <rect x="192" y="83" width="7" height="7" fill="#34dcd3"/>
        <rect x="164" y="90" width="7" height="7" fill="#62d42d"/>
        <rect x="192" y="90" width="7" height="7" fill="#34dcd3"/>
        <rect x="164" y="97" width="7" height="7" fill="#34dcd3"/>
        <rect x="192" y="97" width="7" height="7" fill="#1caffd"/>
        <rect x="164" y="104" width="7" height="7" fill="#34dcd3"/>
        <rect x="192" y="104" width="7" height="7" fill="#1caffd"/>
        <rect x="171" y="111" width="7" height="7" fill="#34dcd3"/>
        <rect x="185" y="111" width="7" height="7" fill="#1caffd"/>
        <rect x="178" y="118" width="7" height="7" fill="#1caffd"/>
        <rect x="213" y="76" width="7" height="7" fill="#1caffd"/>
        <rect x="220" y="76" width="7" height="7" fill="#1caffd"/>
        <rect x="227" y="76" width="7" height="7" fill="#1caffd"/>
        <rect x="206" y="83" width="7" height="7" fill="#1caffd"/>
        <rect x="234" y="83" width="7" height="7" fill="#003eff"/>
        <rect x="206" y="90" width="7" height="7" fill="#1caffd"/>
        <rect x="234" y="90" width="7" height="7" fill="#003eff"/>
        <rect x="206" y="97" width="7" height="7" fill="#1caffd"/>
        <rect x="213" y="97" width="7" height="7" fill="#003eff"/>
        <rect x="220" y="97" width="7" height="7" fill="#003eff"/>
        <rect x="227" y="97" width="7" height="7" fill="#003eff"/>
        <rect x="234" y="97" width="7" height="7" fill="#003eff"/>
        <rect x="206" y="104" width="7" height="7" fill="#003eff"/>
        <rect x="234" y="104" width="7" height="7" fill="#6400ff"/>
        <rect x="206" y="111" width="7" height="7" fill="#003eff"/>
        <rect x="234" y="111" width="7" height="7" fill="#6400ff"/>
        <rect x="206" y="118" width="7" height="7" fill="#003eff"/>
        <rect x="234" y="118" width="7" height="7" fill="#6400ff"/>
        <rect x="255" y="76" width="7" height="7" fill="#003eff"/>
        <rect x="262" y="76" width="7" height="7" fill="#6400ff"/>
        <rect x="269" y="76" width="7" height="7" fill="#6400ff"/>
        <rect x="276" y="76" width="7" height="7" fill="#6400ff"/>
        <rect x="248" y="83" width="7" height="7" fill="#003eff"/>
        <rect x="248" y="90" width="7" height="7" fill="#6400ff"/>
        <rect x="255" y="97" width="7" height="7" fill="#6400ff"/>
        <rect x="262" y="97" width="7" height="7" fill="#ff00b7"/>
        <rect x="269" y="97" width="7" height="7" fill="#ff00b7"/>
        <rect x="276" y="104" width="7" height="7" fill="#ff00b7"/>
        <rect x="276" y="111" width="7" height="7" fill="#ff8bf6"/>
        <rect x="248" y="118" width="7" height="7" fill="#ff00b7"/>
        <rect x="255" y="118" width="7" height="7" fill="#ff00b7"/>
        <rect x="262" y="118" width="7" height="7" fill="#ff00b7"/>
        <rect x="269" y="118" width="7" height="7" fill="#ff8bf6"/>
      </g>
    </svg>`,

  /* Real or Fake - the front page: masthead, a big headline and the red
     stamp coming down on it. */
  "real-or-fake": `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <rect width="320" height="200" fill="#e2d9c4"/>
      <g transform="rotate(-3 160 100)">
        <rect x="40" y="14" width="240" height="190" fill="#f4efe4" stroke="#cfc4ac"/>
        <line x1="54" y1="30" x2="266" y2="30" stroke="#1b1915" stroke-width="1.5"/>
        <line x1="54" y1="33" x2="266" y2="33" stroke="#1b1915" stroke-width="0.6"/>
        <text x="160" y="62" font-family="'Playfair Display', Georgia, serif" font-weight="900" font-size="28"
              fill="#1b1915" text-anchor="middle">Real <tspan font-size="17" font-style="italic" font-weight="700">or</tspan> Fake</text>
        <line x1="54" y1="72" x2="266" y2="72" stroke="#1b1915" stroke-width="0.6"/>
        <line x1="54" y1="75" x2="266" y2="75" stroke="#1b1915" stroke-width="1.5"/>
        <g fill="#1b1915">
          <rect x="54" y="88" width="212" height="9" rx="1"/>
          <rect x="54" y="102" width="168" height="9" rx="1"/>
        </g>
        <g fill="#1b1915" opacity="0.35">
          <rect x="54" y="122" width="100" height="3"/><rect x="166" y="122" width="100" height="3"/>
          <rect x="54" y="130" width="100" height="3"/><rect x="166" y="130" width="100" height="3"/>
          <rect x="54" y="138" width="86" height="3"/><rect x="166" y="138" width="100" height="3"/>
          <rect x="54" y="146" width="100" height="3"/><rect x="166" y="146" width="72" height="3"/>
          <rect x="54" y="154" width="94" height="3"/><rect x="166" y="154" width="100" height="3"/>
          <rect x="54" y="162" width="100" height="3"/><rect x="166" y="162" width="90" height="3"/>
        </g>
      </g>
      <g transform="rotate(12 228 132)" opacity="0.92">
        <rect x="186" y="112" width="86" height="38" rx="4" fill="none" stroke="#b3261e" stroke-width="4"/>
        <text x="229" y="141" font-family="'JetBrains Mono', monospace" font-weight="700" font-size="24"
              letter-spacing="3" fill="#b3261e" text-anchor="middle">FAKE</text>
      </g>
    </svg>`,

  /* Lost in Translation — the two-pane translator, mystery phrase on the left,
     a question mark where the meaning should be. */
  translate: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <rect width="320" height="200" fill="#f1f3f4"/>
      <rect x="22" y="30" width="276" height="140" rx="10" fill="#ffffff" stroke="#dadce0"/>
      <line x1="160" y1="30" x2="160" y2="170" stroke="#dadce0"/>
      <line x1="22" y1="62" x2="298" y2="62" stroke="#dadce0"/>
      <!-- active tab underlines -->
      <rect x="36" y="59" width="62" height="3" fill="#1a73e8"/>
      <rect x="174" y="59" width="46" height="3" fill="#1a73e8"/>
      <g font-family="Inter, sans-serif" font-size="9" fill="#5f6368">
        <text x="36" y="52">Detect language</text>
        <text x="174" y="52">English</text>
      </g>
      <!-- mystery phrase (script-ish glyph blocks) -->
      <g fill="#202124">
        <rect x="36" y="80" width="30" height="9" rx="2"/>
        <rect x="70" y="80" width="46" height="9" rx="2"/>
        <rect x="36" y="97" width="52" height="9" rx="2"/>
        <rect x="92" y="97" width="26" height="9" rx="2"/>
        <rect x="36" y="114" width="38" height="9" rx="2"/>
      </g>
      <!-- the unknown meaning -->
      <text x="212" y="122" font-family="Inter, sans-serif" font-size="64"
            font-weight="300" fill="#1a73e8" text-anchor="middle">?</text>
    </svg>`,

  /* Yahtzee — the game's table seen from above, in its noir room: the
     harlequin casino carpet round the edges, black lacquer rails with a gold
     inlay and a crimson cushion, blue velvet lit by one lamp, two clear red
     casino dice, and DICE in gold Limelight with a four-point glint. */
  yahtzee: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <!-- the carpet: diamonds in two navies, a crimson-and-gold lozenge in
             the bright ones, a gold star in the dark -->
        <pattern id="yz-carpet" width="36" height="36" patternUnits="userSpaceOnUse">
          <rect width="36" height="36" fill="#070622"/>
          <path d="M18 0 L36 18 L18 36 L0 18 Z" fill="#15145e"/>
          <path d="M18 2.6 L33.4 18 L18 33.4 L2.6 18 Z" fill="none" stroke="#c21c3a" stroke-opacity="0.7" stroke-width="0.5"/>
          <path d="M18 12 L24 18 L18 24 L12 18 Z" fill="#8e1029"/>
          <path d="M18 15 L21 18 L18 21 L15 18 Z" fill="#d9a640"/>
          <path d="M0 -3.6 Q0 0 2.5 0 Q0 0 0 3.6 Q0 0 -2.5 0 Q0 0 0 -3.6 Z M36 -3.6 Q36 0 38.5 0 Q36 0 36 3.6 Q36 0 33.5 0 Q36 0 36 -3.6 Z M0 32.4 Q0 36 2.5 36 Q0 36 0 39.6 Q0 36 -2.5 36 Q0 36 0 32.4 Z M36 32.4 Q36 36 38.5 36 Q36 36 36 39.6 Q36 36 33.5 36 Q36 36 36 32.4 Z" fill="#d9a640"/>
        </pattern>
        <!-- blue velvet, brightest under the lamp -->
        <radialGradient id="yz-velvet" cx="0.5" cy="0.46" r="0.62">
          <stop offset="0" stop-color="#3a42ee"/>
          <stop offset="0.55" stop-color="#2329b8"/>
          <stop offset="1" stop-color="#0d0f5a"/>
        </radialGradient>
        <filter id="yz-nap" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="7" result="n"/>
          <feColorMatrix in="n" type="matrix" result="dark"
                         values="0 0 0 0 0.02  0 0 0 0 0.02  0 0 0 0 0.12  -1.1 0 0 0 0.62"/>
          <feColorMatrix in="n" type="matrix" result="light"
                         values="0 0 0 0 0.6  0 0 0 0 0.65  0 0 0 0 1  0.9 0 0 0 -0.5"/>
          <feMerge><feMergeNode in="dark"/><feMergeNode in="light"/></feMerge>
        </filter>
        <!-- clear red casino plastic: lit through from the top left -->
        <linearGradient id="yz-red" x1="0.1" y1="0" x2="0.8" y2="1">
          <stop offset="0" stop-color="#f2283e"/>
          <stop offset="0.5" stop-color="#d0142f"/>
          <stop offset="1" stop-color="#7a0618"/>
        </linearGradient>
        <radialGradient id="yz-glow" cx="0.62" cy="0.7" r="0.55">
          <stop offset="0" stop-color="#ff6a70" stop-opacity="0.35"/>
          <stop offset="1" stop-color="#ff8a8a" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="yz-pip" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stop-color="#ffffff"/>
          <stop offset="1" stop-color="#e6dccd"/>
        </radialGradient>
        <!-- gold leaf for the word -->
        <linearGradient id="yz-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff3c4"/>
          <stop offset="0.45" stop-color="#f0c35a"/>
          <stop offset="1" stop-color="#b07a1e"/>
        </linearGradient>
        <filter id="yz-drop" x="-45%" y="-45%" width="190%" height="190%">
          <feDropShadow dx="1.5" dy="3" stdDeviation="1.4" flood-color="#02021a" flood-opacity="0.7"/>
          <feDropShadow dx="4" dy="9" stdDeviation="6" flood-color="#02021a" flood-opacity="0.55"/>
        </filter>
        <filter id="yz-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.9"/>
        </filter>
        <filter id="yz-blur" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="0.5"/>
        </filter>
        <radialGradient id="yz-room" cx="0.5" cy="0.46" r="0.72">
          <stop offset="0.55" stop-color="#020108" stop-opacity="0"/>
          <stop offset="1" stop-color="#020108" stop-opacity="0.85"/>
        </radialGradient>
        <!-- four-point glint -->
        <symbol id="yz-star" viewBox="-10 -10 20 20" overflow="visible">
          <path d="M0 -10 Q0.9 -0.9 10 0 Q0.9 0.9 0 10 Q-0.9 0.9 -10 0 Q-0.9 -0.9 0 -10 Z" fill="#fff8de"/>
          <circle r="2.2" fill="#ffffff"/>
        </symbol>
      </defs>

      <!-- the carpet, dim and a little soft -->
      <rect width="320" height="200" fill="url(#yz-carpet)" filter="url(#yz-blur)"/>
      <rect width="320" height="200" fill="#03020a" opacity="0.45"/>

      <!-- the table: lacquer rail, gold inlay, crimson cushion, velvet -->
      <g filter="url(#yz-drop)">
        <rect x="20" y="16" width="280" height="168" rx="16" fill="#050409"/>
      </g>
      <rect x="21.5" y="17.5" width="277" height="165" rx="14.5" fill="none" stroke="#e8b64c" stroke-opacity="0.75" stroke-width="1"/>
      <rect x="27" y="23" width="266" height="154" rx="10" fill="none" stroke="#e8b64c" stroke-opacity="0.35" stroke-width="0.6"/>
      <rect x="31" y="27" width="258" height="146" rx="8" fill="#8e1029"/>
      <rect x="34" y="30" width="252" height="140" rx="6" fill="url(#yz-velvet)"/>
      <rect x="34" y="30" width="252" height="140" rx="6" filter="url(#yz-nap)" opacity="0.45"/>
      <rect x="34" y="30" width="252" height="140" rx="6" fill="none" stroke="#000" stroke-opacity="0.45" stroke-width="3"/>

      <!-- two dice, thrown: a five low on the left, a three high on the right -->
      <g transform="translate(42,108) rotate(-14 26 26) scale(0.9)" filter="url(#yz-drop)">
        <rect width="58" height="58" rx="8" fill="url(#yz-red)"/>
        <rect width="58" height="58" rx="8" fill="url(#yz-glow)"/>
        <rect x="0.7" y="0.7" width="56.6" height="56.6" rx="7.3" fill="none" stroke="#ff9aa6" stroke-opacity="0.55" stroke-width="1.4"/>
        <path d="M3 26 L3 11 Q3 3 11 3 L44 3 Q30 7 19 15 Q9 22 3 26 Z" fill="#ffffff" opacity="0.32"/>
        <path d="M8 20 Q9 9 20 8" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" filter="url(#yz-soft)" opacity="0.8"/>
        <g fill="url(#yz-pip)"><circle cx="16" cy="16" r="5"/><circle cx="42" cy="16" r="5"/><circle cx="29" cy="29" r="5"/><circle cx="16" cy="42" r="5"/><circle cx="42" cy="42" r="5"/></g>
      </g>
      <g transform="translate(236,38) rotate(17 25 25) scale(0.8)" filter="url(#yz-drop)">
        <rect width="58" height="58" rx="8" fill="url(#yz-red)"/>
        <rect width="58" height="58" rx="8" fill="url(#yz-glow)"/>
        <rect x="0.7" y="0.7" width="56.6" height="56.6" rx="7.3" fill="none" stroke="#ff9aa6" stroke-opacity="0.55" stroke-width="1.4"/>
        <path d="M3 26 L3 11 Q3 3 11 3 L44 3 Q30 7 19 15 Q9 22 3 26 Z" fill="#ffffff" opacity="0.32"/>
        <path d="M8 20 Q9 9 20 8" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" filter="url(#yz-soft)" opacity="0.8"/>
        <g fill="url(#yz-pip)"><circle cx="16" cy="16" r="5"/><circle cx="29" cy="29" r="5"/><circle cx="42" cy="42" r="5"/></g>
      </g>

      <!-- the word, in gold leaf with a deep edge -->
      <g font-family="Limelight, 'Playfair Display', Georgia, serif" font-size="64" letter-spacing="4" text-anchor="middle" filter="url(#yz-drop)">
        <text x="160" y="124" fill="#5a3a0a">DICE</text>
        <text x="160" y="121" fill="url(#yz-gold)">DICE</text>
      </g>

      <!-- glints: one on the word, one on each die -->
      <use href="#yz-star" x="94" y="72" width="16" height="16"/>
      <use href="#yz-star" x="46" y="112" width="11" height="11"/>
      <use href="#yz-star" x="276" y="44" width="9" height="9"/>

      <!-- the room's dark beyond the lamp -->
      <rect width="320" height="200" fill="url(#yz-room)"/>
    </svg>`,


  /* Infinite Kitchen — the game's Tuscan kitchen: a dark walnut counter lit
     from the window, the title in Fraunces italic (brass "Infinite", cream
     "Kitchen" with a thick edge), and one real recipe from the game laid out
     in its own paper pantry chips, the result still marked new. */
  'infinite-kitchen': `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ik-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#5a3822"/>
          <stop offset="0.5" stop-color="#3a2415"/>
          <stop offset="1" stop-color="#22140a"/>
        </linearGradient>
        <!-- long walnut grain running across the board -->
        <filter id="ik-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.22" numOctaves="3" seed="5" result="n"/>
          <feColorMatrix in="n" type="matrix"
                         values="0 0 0 0 0.09  0 0 0 0 0.05  0 0 0 0 0.02  1.6 0 0 0 -0.55"/>
        </filter>
        <radialGradient id="ik-window" cx="0.18" cy="0.05" r="0.95">
          <stop offset="0" stop-color="#ffd9a0" stop-opacity="0.32"/>
          <stop offset="0.55" stop-color="#ffd9a0" stop-opacity="0.06"/>
          <stop offset="1" stop-color="#0d0703" stop-opacity="0.45"/>
        </radialGradient>
        <linearGradient id="ik-cream" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fffaf0"/>
          <stop offset="1" stop-color="#ecdcbd"/>
        </linearGradient>
        <linearGradient id="ik-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#e8cb8a"/>
          <stop offset="1" stop-color="#b48a42"/>
        </linearGradient>
        <linearGradient id="ik-paper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fbf1dc"/>
          <stop offset="1" stop-color="#f4e6c8"/>
        </linearGradient>
        <filter id="ik-drop" x="-15%" y="-30%" width="130%" height="170%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0d0703" flood-opacity="0.65"/>
        </filter>
        <filter id="ik-chip" x="-20%" y="-40%" width="140%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#140a00" flood-opacity="0.5"/>
        </filter>
      </defs>

      <rect width="320" height="200" fill="url(#ik-wood)"/>
      <rect width="320" height="200" filter="url(#ik-grain)"/>
      <rect width="320" height="200" fill="url(#ik-window)"/>

      <!-- the title -->
      <g font-family="Fraunces, Georgia, serif" font-style="italic" font-weight="700" text-anchor="middle" filter="url(#ik-drop)">
        <text x="160" y="58" font-size="34" fill="url(#ik-brass)" letter-spacing="0.5">Infinite</text>
        <text x="160" y="124" font-size="70" fill="#b39468">Kitchen</text>
        <text x="160" y="121" font-size="70" fill="url(#ik-cream)">Kitchen</text>
      </g>

      <!-- Flour + Water = Dough, in the pantry's paper chips -->
      <g font-family="Inter, system-ui, sans-serif" font-weight="500">
        <g filter="url(#ik-chip)"><rect x="47.5" y="148" width="50" height="24" rx="4" fill="url(#ik-paper)" stroke="#c9b28a"/></g>
        <text x="57.5" y="164.5" font-size="12.5" fill="#2b2219">Flour</text>
        <text x="109.5" y="165" text-anchor="middle" font-size="17" fill="#f7efdf">+</text>
        <g filter="url(#ik-chip)"><rect x="121.5" y="148" width="56" height="24" rx="4" fill="url(#ik-paper)" stroke="#c9b28a"/></g>
        <text x="131.5" y="164.5" font-size="12.5" fill="#2b2219">Water</text>
        <text x="189.5" y="165" text-anchor="middle" font-size="17" fill="#f7efdf">=</text>
        <g filter="url(#ik-chip)"><rect x="201.5" y="148" width="71" height="24" rx="4" fill="url(#ik-paper)" stroke="#c9b28a"/></g>
        <text x="211.5" y="164.5" font-size="12.5" fill="#2b2219">Dough</text>
        <circle cx="259.5" cy="160.0" r="3" fill="#b5462f"/>
      </g>
      <!-- a little spilt flour -->
      <g fill="#fbf1dc" opacity="0.55"><circle cx="69.5" cy="181.6" r="1.2"/><circle cx="70.4" cy="181.1" r="1.0"/><circle cx="52.9" cy="181.1" r="1.0"/><circle cx="90.7" cy="176.9" r="0.7"/><circle cx="47.1" cy="184.1" r="1.1"/><circle cx="44.1" cy="185.8" r="1.3"/><circle cx="82.0" cy="182.2" r="0.6"/><circle cx="42.4" cy="181.3" r="0.5"/><circle cx="53.3" cy="178.4" r="0.5"/><circle cx="70.3" cy="180.4" r="1.2"/><circle cx="73.7" cy="182.4" r="0.9"/><circle cx="82.6" cy="180.6" r="0.7"/><circle cx="103.4" cy="186.0" r="1.2"/><circle cx="85.4" cy="179.2" r="0.7"/></g>
    </svg>`,
  /* Dailies — the almanac's own cover: cream paper, the lemon-peel D drawn
     in fine-liner, the name in a book serif, and today's list ticked off. */
  dailies: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="dl-wob" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3"/>
          <feDisplacementMap in="SourceGraphic" scale="2.4"/>
        </filter>
        <filter id="dl-grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5"/>
          <feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.1  0 0 0 0 0.08  0 0 0 0.09 0"/></filter>
        <path id="dl-peel" d="M98 30 C86 18 70 24 76 36 C80 44 92 38 92 30 M92 30 C96 60 88 92 96 122 C100 136 86 142 78 134 M92 30 C150 18 178 46 176 76 C174 112 140 130 96 122"/>
      </defs>
      <rect width="320" height="200" fill="#f4efe2"/>
      <rect width="320" height="200" filter="url(#dl-grain)"/>
      <rect x="9" y="9" width="302" height="182" fill="none" stroke="#1f1b16" stroke-width="1" filter="url(#dl-wob)"/>
      <rect x="13" y="13" width="294" height="174" fill="none" stroke="#1f1b16" stroke-width=".5" filter="url(#dl-wob)"/>
      <g transform="translate(0 34) scale(.7)" filter="url(#dl-wob)" stroke-linecap="round" stroke-linejoin="round">
        <path d="M46 92 C30 84 22 70 26 56 C40 62 48 76 46 92 Z" fill="#5f8a4f" stroke="#1f1b16" stroke-width="1.1"/>
        <g fill="none">
          <use href="#dl-peel" stroke="#1f1b16" stroke-width="13"/>
          <use href="#dl-peel" stroke="#f2c53d" stroke-width="10.5"/>
          <use href="#dl-peel" stroke="#fbf1c9" stroke-width="2.5" stroke-dasharray="16 22"/>
        </g>
        <circle cx="66" cy="118" r="21" fill="#f2c53d" stroke="#1f1b16" stroke-width="1.2"/>
        <circle cx="66" cy="118" r="17" fill="#fbe7a1" stroke="#1f1b16" stroke-width=".8"/>
        <path d="M66 101 V135 M49 118 H83 M54 106 L78 130 M78 106 L54 130" stroke="#e7b52c" stroke-width="1.4"/>
        <path d="M168 40 C176 22 194 16 210 20 C204 36 186 44 168 40 Z" fill="#5f8a4f" stroke="#1f1b16" stroke-width="1.1"/>
        <path d="M170 39 C182 32 194 26 206 22" fill="none" stroke="#1f1b16" stroke-width=".7"/>
      </g>
      <text x="228" y="90" font-family="'Cormorant Garamond', 'Iowan Old Style', Georgia, serif" font-size="40" font-weight="700" fill="#1f1b16" text-anchor="middle">Dailies</text>
      <path d="M168 98 Q228 94 288 98" stroke="#1f1b16" stroke-width=".8" fill="none" filter="url(#dl-wob)"/>
      <g font-family="'Cormorant Garamond', Georgia, serif" font-size="15" font-style="italic" fill="#1f1b16" filter="url(#dl-wob)">
        <g stroke="#1f1b16" stroke-width="1" fill="none" stroke-linecap="round">
          <rect x="186" y="114" width="10" height="10"/><path d="M187 119 l3 4 l7 -10" stroke-width="1.6"/>
          <rect x="186" y="134" width="10" height="10"/><path d="M187 139 l3 4 l7 -10" stroke-width="1.6"/>
          <rect x="186" y="154" width="10" height="10"/>
          <path d="M203 120 h44" stroke-width=".9"/><path d="M203 140 h56" stroke-width=".9"/>
        </g>
        <text x="204" y="124">Wordle</text>
        <text x="204" y="144">Connections</text>
        <text x="204" y="164">Strands</text>
      </g>
    </svg>`,
  /* Don Marbleone — "DON" laser-carved into his forehead, caught mid-burn
     with the N still glowing: a real shot of the game (bust/cover.jpg). */
  bust: `<img src="bust/cover.jpg?v=4" alt="" loading="lazy" />`,
  /* Destroy — the word half blown away: a chunk bitten out of it, pixel
     fire where the rocket landed, and a few loose letters on the floor. */
  destroy: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <mask id="ds-bite">
          <rect width="320" height="200" fill="#fff"/>
          <path d="M214 58 L236 70 L252 62 L262 84 L278 90 L268 110 L276 128 L252 132 L240 146 L226 128 L206 124 L212 104 L200 88 Z" fill="#000"/>
        </mask>
      </defs>
      <rect width="320" height="200" fill="#0b0b0f"/>
      <g mask="url(#ds-bite)">
        <text x="160" y="128" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="70"
              letter-spacing="2" fill="#7a1f0b" transform="translate(4,4)">DESTROY</text>
        <text x="160" y="128" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="70"
              letter-spacing="2" fill="#ff6a3d">DESTROY</text>
      </g>
      <g>
        <rect x="228" y="90" width="12" height="12" fill="#fff3b0"/>
        <rect x="240" y="96" width="9" height="9" fill="#ffc23d"/>
        <rect x="219" y="102" width="9" height="9" fill="#ffc23d"/>
        <rect x="246" y="84" width="6" height="6" fill="#ff7a1a"/>
        <rect x="231" y="78" width="6" height="6" fill="#ff7a1a"/>
        <rect x="252" y="108" width="6" height="6" fill="#b8341b"/>
        <rect x="212" y="90" width="6" height="6" fill="#b8341b"/>
        <rect x="237" y="112" width="6" height="6" fill="#ff7a1a"/>
        <rect x="258" y="74" width="3" height="3" fill="#ffd166"/>
        <rect x="204" y="76" width="3" height="3" fill="#ffd166"/>
        <rect x="266" y="98" width="3" height="3" fill="#ffd166"/>
      </g>
      <g font-family="Anton, Impact, sans-serif" font-size="22" fill="#ff6a3d">
        <text transform="translate(236,184) rotate(24)">R</text>
        <text transform="translate(266,186) rotate(-68)">O</text>
      </g>
      <rect x="0" y="186" width="320" height="14" fill="#16161d"/>
    </svg>`,
};

/* =========================================================================
   The multiplayer covers (BOARD_GAMES in projects.js), shown in the
   scrolling band on the hub. Same recipe as the tiles above: each game's
   own display face and palette, a lit, textured backdrop, and the one
   object the game is about.
   ========================================================================= */
Object.assign(ARTWORK, {
  /* VITALIS — the app's orb (images/vitalis-orb.png, drawn by its own badge
     code) and the name in its Michroma, centred across the top as one
     lockup with the name centred on the orb, on its dotted paper; its
     halftone astronaut (images/vitalis-body.jpg, a render of its 3D body)
     rising from the bottom with the real halftone heart from its organ view
     (images/vitalis-heart.png) glowing at his chest;
     and the credit bottom left. */
  vitalis: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="vt-grid" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.45" fill="#0e0e0e" opacity="0.13"/>
        </pattern>
        <radialGradient id="vt-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#3fe6ff" stop-opacity="0.65"/>
          <stop offset="0.45" stop-color="#1c6dff" stop-opacity="0.3"/>
          <stop offset="1" stop-color="#1c6dff" stop-opacity="0"/>
        </radialGradient>
      </defs>

      <!-- paper -->
      <rect width="320" height="200" fill="#f5f5f2"/>
      <rect width="320" height="200" fill="url(#vt-grid)"/>

      <!-- the astronaut, rising from the bottom, his heart showing through -->
      <image href="images/vitalis-body.jpg" x="51" y="68" width="315" height="310" style="mix-blend-mode:multiply"/>
      <ellipse cx="219.5" cy="195" rx="37" ry="37" fill="url(#vt-halo)"/>
      <image href="images/vitalis-heart.png" x="203.5" y="170.5" width="34" height="48.4"/>

      <!-- the lockup, centred across the tile: orb, then the name centred on it -->
      <g transform="translate(27 0)">
        <image href="images/vitalis-orb.png" x="0" y="20" width="60" height="60"/>
        <text x="68" y="62" font-family="Michroma, 'Tektur', sans-serif" font-size="31" letter-spacing="5.2"
              fill="#0a1f6b" stroke="#0a1f6b" stroke-width="1.7" stroke-linejoin="round" paint-order="stroke">VITALIS</text>
      </g>

      <!-- credit -->
      <g font-family="Inter, system-ui, sans-serif" font-size="13.5">
        <text x="20" y="166" font-weight="600" fill="#4a4a46">NASA Hackathon</text>
        <text x="20" y="183" font-weight="500" fill="#8a8a85">2026</text>
      </g>
    </svg>`,

  /* Wavelength — the dial itself rising from the bottom edge: cream face,
     the hidden 2-3-4-3-2 target, the red needle, on the game's navy. */
  wavelength: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="wl-bg" cx="0.5" cy="0.95" r="0.85">
          <stop offset="0" stop-color="#2a557d"/>
          <stop offset="1" stop-color="#0f2234"/>
        </radialGradient>
        <filter id="wl-sh" x="-20%" y="-30%" width="140%" height="160%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity="0.45"/>
        </filter>
      </defs>
      <rect width="320" height="200" fill="url(#wl-bg)"/>
      <g opacity="0.08" fill="none" stroke="#f8f3e9" stroke-width="1">
        <circle cx="160" cy="214" r="150"/><circle cx="160" cy="214" r="176"/><circle cx="160" cy="214" r="202"/>
      </g>
      <text x="160" y="58" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-style="italic" font-weight="700" font-size="46" fill="#f8f3e9" filter="url(#wl-sh)">Wavelength</text>
      <g transform="translate(160 206)" filter="url(#wl-sh)">
        <circle r="122" fill="#f8f3e9"/>
        <circle r="115" fill="#1d3d5c"/>
        <circle r="108" fill="#f4efe4"/>
        <g transform="rotate(14)">
          <path d="M0 0L-40.4 -100.2A108 108 0 0 1 -22.8 -105.6Z" fill="#f3b52f"/>
          <path d="M0 0L-22.8 -105.6A108 108 0 0 1 -5.6 -107.9Z" fill="#ee7a33"/>
          <path d="M0 0L-5.6 -107.9A108 108 0 0 1 11.3 -107.4Z" fill="#a8d4e6"/>
          <path d="M0 0L11.3 -107.4A108 108 0 0 1 28 -104.3Z" fill="#ee7a33"/>
          <path d="M0 0L28 -104.3A108 108 0 0 1 44.2 -98.5Z" fill="#f3b52f"/>
          <text x="-23" y="-86" text-anchor="middle" font-family="Rubik, Arial, sans-serif" font-weight="700" font-size="10" fill="#7a4a10" transform="rotate(-12 -23 -86)">2</text>
          <text x="-8" y="-90" text-anchor="middle" font-family="Rubik, Arial, sans-serif" font-weight="700" font-size="10" fill="#fff" transform="rotate(-4 -8 -90)">3</text>
          <text x="3" y="-91" text-anchor="middle" font-family="Rubik, Arial, sans-serif" font-weight="700" font-size="11" fill="#1d3d5c">4</text>
          <text x="19" y="-89" text-anchor="middle" font-family="Rubik, Arial, sans-serif" font-weight="700" font-size="10" fill="#fff" transform="rotate(8 19 -89)">3</text>
          <text x="35" y="-84" text-anchor="middle" font-family="Rubik, Arial, sans-serif" font-weight="700" font-size="10" fill="#7a4a10" transform="rotate(16 35 -84)">2</text>
        </g>
        <path d="M-3.5 0L0 -100L3.5 0Z" fill="#d8342b" transform="rotate(22)"/>
        <circle r="17" fill="#d8342b"/>
        <circle r="17" fill="none" stroke="#9e1f19" stroke-width="2"/>
        <circle cx="-5" cy="-5" r="5" fill="#fff" opacity="0.25"/>
      </g>
      <rect x="18" y="186" width="24" height="9" rx="4.5" fill="#7fd8c3"/>
      <rect x="278" y="186" width="24" height="9" rx="4.5" fill="#7fd8c3"/>
    </svg>`,

  /* Imposter — a row of cards that all say the same word, except the one
     lifted out of line: pink, a question mark, a glow. */
  imposter: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="im-bg" cx="0.62" cy="0.62" r="0.8">
          <stop offset="0" stop-color="#3a2768"/>
          <stop offset="1" stop-color="#140c26"/>
        </radialGradient>
        <radialGradient id="im-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#ff3d6e" stop-opacity="0.55"/>
          <stop offset="1" stop-color="#ff3d6e" stop-opacity="0"/>
        </radialGradient>
        <filter id="im-sh" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#000" flood-opacity="0.5"/>
        </filter>
      </defs>
      <rect width="320" height="200" fill="url(#im-bg)"/>
      <text x="22" y="56" font-family="'Bricolage Grotesque', Arial, sans-serif" font-weight="800" font-size="44" letter-spacing="-1.5" fill="#f6f0ff">Imposter</text>
      <g font-family="'Space Mono', monospace" font-weight="700" font-size="9" text-anchor="middle" fill="#271b44">
        <g transform="translate(40 150) rotate(-10)" filter="url(#im-sh)"><rect x="-24" y="-34" width="48" height="68" rx="7" fill="#f6f0ff"/><text y="3">PIZZA</text></g>
        <g transform="translate(94 140) rotate(-4)" filter="url(#im-sh)"><rect x="-24" y="-34" width="48" height="68" rx="7" fill="#f6f0ff"/><text y="3">PIZZA</text></g>
        <g transform="translate(226 140) rotate(5)" filter="url(#im-sh)"><rect x="-24" y="-34" width="48" height="68" rx="7" fill="#f6f0ff"/><text y="3">PIZZA</text></g>
        <g transform="translate(280 150) rotate(11)" filter="url(#im-sh)"><rect x="-24" y="-34" width="48" height="68" rx="7" fill="#f6f0ff"/><text y="3">PIZZA</text></g>
      </g>
      <ellipse cx="160" cy="118" rx="62" ry="62" fill="url(#im-glow)"/>
      <g transform="translate(160 118) rotate(3)" filter="url(#im-sh)">
        <rect x="-30" y="-42" width="60" height="84" rx="9" fill="#ff3d6e"/>
        <rect x="-30" y="-42" width="60" height="84" rx="9" fill="none" stroke="#ffd1dd" stroke-width="2" opacity="0.6"/>
        <text y="16" text-anchor="middle" font-family="'Bricolage Grotesque', Arial, sans-serif" font-weight="800" font-size="50" fill="#fff">?</text>
      </g>
    </svg>`,

  /* Out of Ten — the game's own black-on-white, a prompt card, and a judge's
     red scorecard held up: 7. */
  "out-of-ten": `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="ot-sh" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#000" flood-opacity="0.22"/>
        </filter>
      </defs>
      <rect width="320" height="200" fill="#ffffff"/>
      <rect width="320" height="200" fill="#f3f3f3" opacity="0.6"/>
      <g font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="700" fill="#000" letter-spacing="-2">
        <text x="22" y="82" font-size="50">Out of</text>
        <text x="22" y="134" font-size="50">Ten.</text>
      </g>
      <g transform="translate(232 92) rotate(-8)" filter="url(#ot-sh)">
        <rect x="-44" y="-62" width="88" height="124" rx="10" fill="#000"/>
        <g font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="700" font-size="10.5" fill="#fff">
          <text x="-35" y="-38">A movie</text>
          <text x="-35" y="-24">that's a 3</text>
          <text x="-35" y="-10">out of ten.</text>
        </g>
        <text x="-34" y="52" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="700" font-size="7" fill="#fff">Out of Ten.</text>
      </g>
      <g transform="translate(268 148) rotate(9)" filter="url(#ot-sh)">
        <rect x="-4" y="10" width="8" height="40" rx="2" fill="#c9c9c9"/>
        <rect x="-30" y="-28" width="60" height="46" rx="6" fill="#e5322d"/>
        <text y="12" text-anchor="middle" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-weight="700" font-size="38" fill="#fff">7</text>
      </g>
    </svg>`,

  /* Draft — an auction: the word in the game's heavy black face, a bid
     paddle up, chips stacked, the price in money green. */
  draft: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="dr-bg" cx="0.75" cy="0.35" r="0.85">
          <stop offset="0" stop-color="#1d2a24"/>
          <stop offset="0.6" stop-color="#11161b"/>
          <stop offset="1" stop-color="#0a0d10"/>
        </radialGradient>
        <radialGradient id="dr-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#2fe08a" stop-opacity="0.35"/>
          <stop offset="1" stop-color="#2fe08a" stop-opacity="0"/>
        </radialGradient>
        <filter id="dr-sh" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#000" flood-opacity="0.55"/>
        </filter>
        <g id="dr-chip">
          <ellipse cx="0" cy="3" rx="17" ry="6" fill="#0d7a45"/>
          <ellipse cx="0" cy="0" rx="17" ry="6" fill="#2fe08a"/>
          <ellipse cx="0" cy="0" rx="11" ry="3.6" fill="none" stroke="#e9fff3" stroke-width="1.4" stroke-dasharray="3 2.4"/>
        </g>
      </defs>
      <rect width="320" height="200" fill="url(#dr-bg)"/>
      <g opacity="0.06" stroke="#f4f1ea">
        <path d="M0 40H320M0 80H320M0 120H320M0 160H320"/>
      </g>
      <text x="20" y="104" font-family="'Archivo Black', Arial Black, sans-serif" font-size="54" letter-spacing="-2" fill="#f4f1ea" filter="url(#dr-sh)">DRAFT</text>
      <g transform="translate(26 158)">
        <rect width="92" height="26" rx="6" fill="#20262e"/>
        <text x="10" y="18" font-family="'Space Mono', monospace" font-weight="700" font-size="14" fill="#2fe08a">$120</text>
        <text x="62" y="18" font-family="'Space Mono', monospace" font-weight="700" font-size="11" fill="#ffcf3f">▲</text>
      </g>
      <ellipse cx="256" cy="106" rx="80" ry="80" fill="url(#dr-glow)"/>
      <g filter="url(#dr-sh)">
        <use href="#dr-chip" x="214" y="172"/><use href="#dr-chip" x="214" y="164"/><use href="#dr-chip" x="214" y="156"/>
        <use href="#dr-chip" x="250" y="176"/><use href="#dr-chip" x="250" y="168"/>
      </g>
      <g transform="translate(276 84) rotate(14)" filter="url(#dr-sh)">
        <rect x="-5" y="22" width="10" height="64" rx="4" fill="#b98a58"/>
        <rect x="-5" y="22" width="4" height="64" rx="2" fill="#d9ab78"/>
        <circle r="36" fill="#ff5a1f"/>
        <circle r="36" fill="none" stroke="#ffb08a" stroke-width="2" opacity="0.5"/>
        <text y="16" text-anchor="middle" font-family="'Archivo Black', Arial Black, sans-serif" font-size="44" fill="#fff">$</text>
      </g>
    </svg>`,

  /* 21 Questions — a page of the notebook it's played in: ruled lines, a
     red margin, the title in pen and one circled YES. */
  "21-questions": `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="tq-paper" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fdf9ee"/>
          <stop offset="1" stop-color="#efe6cf"/>
        </linearGradient>
        <filter id="tq-ink">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="2" result="n"/>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.2"/>
        </filter>
      </defs>
      <rect width="320" height="200" fill="url(#tq-paper)"/>
      <g stroke="#b9d3ec" stroke-width="1.2">
        <path d="M0 44H320M0 70H320M0 96H320M0 122H320M0 148H320M0 174H320"/>
      </g>
      <path d="M46 0V200" stroke="#e4572e" stroke-width="1.6" opacity="0.8"/>
      <g fill="#d8cfb9"><circle cx="20" cy="40" r="6"/><circle cx="20" cy="100" r="6"/><circle cx="20" cy="160" r="6"/></g>
      <text x="60" y="112" font-family="Caveat, 'Comic Sans MS', cursive" font-weight="700" font-size="50" fill="#1f2a44" filter="url(#tq-ink)">21 Questions</text>
      <g transform="translate(250 158) rotate(-10)" filter="url(#tq-ink)">
        <ellipse rx="36" ry="20" fill="none" stroke="#2a9d5c" stroke-width="3"/>
        <text y="9" text-anchor="middle" font-family="Caveat, 'Comic Sans MS', cursive" font-weight="700" font-size="28" fill="#2a9d5c">YES!</text>
      </g>
    </svg>`,

  /* Stop the Clock — the game's own clock: a black LED face in its dark
     case, DSEG7 bold-italic digits glowing green over their unlit 8s. */
  "stop-the-clock": `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="sc-bg" cx="0.5" cy="0.6" r="0.8">
          <stop offset="0" stop-color="#131a15"/>
          <stop offset="1" stop-color="#070a08"/>
        </radialGradient>
        <linearGradient id="sc-face" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#050605"/>
          <stop offset="0.6" stop-color="#000"/>
        </linearGradient>
        <filter id="sc-glow" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="2" result="a"/>
          <feGaussianBlur stdDeviation="7" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="a"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <filter id="sc-sh" x="-20%" y="-30%" width="140%" height="160%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity="0.8"/>
        </filter>
      </defs>
      <rect width="320" height="200" fill="url(#sc-bg)"/>
      <text x="160" y="44" text-anchor="middle" font-family="'Russo One', Arial Black, sans-serif" font-size="22" letter-spacing="1" fill="#eef5ef">STOP THE CLOCK</text>
      <g filter="url(#sc-sh)">
        <rect x="24" y="64" width="272" height="112" rx="22" fill="#141615" stroke="#2c2f2d" stroke-width="1"/>
        <rect x="35" y="75" width="250" height="90" rx="13" fill="url(#sc-face)" stroke="#2a2d2b" stroke-width="1"/>
      </g>
      <g font-family="DSEG7, 'Courier New', monospace" font-size="54" text-anchor="middle">
        <text x="160" y="149" fill="#39ff6a" opacity="0.07">88:88</text>
        <text x="160" y="149" fill="#39ff6a" filter="url(#sc-glow)">01:00</text>
      </g>
    </svg>`,
});
