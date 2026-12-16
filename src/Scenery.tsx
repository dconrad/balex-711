export default function Scenery() {
  return (
    <svg className="scene" viewBox="0 0 520 185" aria-hidden>
      <defs>
        <g id="fir">
          <path d="M0 0l-9 23h5l-10 20h6l-10 20h15v10h6V63h15L8 43h6L4 23h5Z" />
        </g>
      </defs>
      <circle cx="350" cy="92" r="71" fill="#ffab46" />
      {[94, 105, 117, 130, 145].map((y, i) => (
        <path
          key={y}
          stroke="#fe7038"
          strokeWidth={3 + i * 2}
          d={"M280 " + y + "h140"}
        />
      ))}
      <path
        fill="#59aa84"
        d="M45 155L153 105 195 96 276 34 301 60 313 64 370 107 412 83 520 117V185H45Z"
      />
      <path
        fill="#ffefd0"
        d="M213 82L276 34 301 60 313 64 339 84 298 67 303 79 278 59 257 81 261 65 233 83 246 68Z"
      />
      <path
        fill="#18715a"
        d="M0 185L135 123 211 110 290 133 386 101 462 115 520 83V185"
      />
      <g fill="#063f35">
        {Array.from({ length: 24 }, (_, i) => (
          <rect
            key={i}
            x={107 + i * 14}
            y={109 + ((i * 37) % 39)}
            width="13"
            height="74"
          />
        ))}
      </g>
      <g stroke="#ffa56a" fill="none">
        <path
          strokeWidth="3"
          d="M35 150L490 150M145 150V74L150 64 155 74V150M367 150V74L372 64 377 74V150M145 91h10m212 0h10"
        />
        <path
          strokeWidth="2"
          d="M35 149Q110 130 150 74Q261 193 372 74Q417 129 490 150"
        />
        {Array.from({ length: 21 }, (_, i) => (
          <path
            key={i}
            d={
              "M" + (161 + i * 10) + " 150V" + (134 - 60 * ((i - 10) / 11) ** 2)
            }
          />
        ))}
      </g>
      <path
        fill="#032f2a"
        d="M0 185L100 145 190 172 257 166 330 177 520 139V185"
      />
      {[70, 101, 432, 462, 497, 520].map((x, i) => (
        <use
          key={x}
          href="#fir"
          fill="#032f2a"
          transform={
            "translate(" +
            x +
            " " +
            [123, 107, 115, 81, 49, 92][i] +
            ") scale(" +
            [0.8, 1.1, 1, 1.5, 2, 1.4][i] +
            ")"
          }
        />
      ))}
      <path
        stroke="#ffeac3"
        strokeWidth="2"
        fill="none"
        d="M170 41q8 0 11 6 4-8 12-8m4-13q5 0 8 5 3-6 9-6M408 50h14m-7-7v14M121 92h10m-5-5v10"
      />
    </svg>
  );
}
