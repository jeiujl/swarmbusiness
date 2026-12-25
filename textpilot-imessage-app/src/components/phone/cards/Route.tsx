/** Off the bridge, down through the city, and round the last corner. cards.css drives the truck along the end of it. */
const WAY = "M268 47 234 43 152 25 131 34 116 52 108 71 83 71 83 96";

/**
 * Where the parcel is: from Oakland, over the bay and into the Mission. Laid
 * out like a map, but only as much of one as a parcel needs.
 */
export function Route() {
  return (
    <svg className="phone-card-art phone-route" viewBox="0 0 280 124" aria-hidden="true" focusable="false">
      <rect width="280" height="124" fill="var(--land)" />
      <g fill="var(--park)">
        <path d="M0 10h30l2 13H0Z" />
        <path d="M92 82h12v15H92Z" />
        <path d="M20 66q14-9 25 2t2 24q-15 8-25-3t-2-23Z" />
        <path d="M252 78q14-6 28 2v30q-20 2-28-9t0-23Z" />
      </g>

      <g fill="none" stroke="var(--street)">
        <g strokeWidth="1.6">
          <path d="M0 34h100M0 47h88M0 60h64M0 74h22M0 88h20M0 102h60M0 116h148M58 0v124M72 0v124M96 60v64M108 60v64M121 60v64M134 78v46M46 0v34M34 23v24M20 23v43M8 23v101M58 86h92M58 97h98M58 108h94" />
          <path d="m84 48 40-38M94 57l44-42M104 66l42-40M112 74l40-38M96 34l26 27M108 23l27 28M120 11l28 30" />
          <path d="M218 90h62M214 104h66M212 118h68M230 62v62M244 58v66M258 54v70M272 60v64M236 74h44M232 12h48M228 26h52M248 0v40M262 0v40" />
        </g>
        <g strokeWidth="3.4">
          <path d="M83 0v124M0 71h108M131 34 60 10H0" />
          <path d="M280 30 250 44l-14 34-8 46" />
        </g>
      </g>
      <path d="M131 34Q112 50 108 71t10 53" fill="none" stroke="var(--road)" strokeWidth="4.6" />

      <path d="M126 0 137 8 152 22l-1 9 5 15-3 13 7 12-3 15 9 14-2 24h45l3-20 6-16 9-11 7-22 7-11-6-10-5-34Z" fill="var(--water)" />
      <path d="M196 27q4-4 7 0l1 7q-4 3-8 0Z" fill="var(--park)" />

      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path d="M234 43 152 25" stroke="var(--road)" strokeWidth="6" strokeLinecap="butt" />
        <path d={WAY} stroke="var(--way-rim)" strokeWidth="8" />
        <path d={WAY} stroke="var(--way-ahead)" strokeWidth="4.8" />
        <path d={WAY} stroke="var(--way)" strokeWidth="4.8" pathLength={1} className="phone-route-done" />
      </g>
      <circle cx="268" cy="47" r="4.6" fill="#fff" stroke="var(--way)" strokeWidth="2.4" />

      <g transform="translate(83 98)" className="phone-route-home">
        <circle r="13" cy="1.4" fill="#000" opacity="0.14" />
        <circle r="12.4" fill="#fff" />
        <circle r="10.6" className="phone-route-pin" />
        <path d="M-5.2.4 0-4.6 5.2.4M-3.7-.4V4.3h7.4V-.4" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="phone-route-house" />
        <path d="M-4.3.5-1.1 3.6 4.6-3.3" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="phone-route-tick" />
      </g>

      <g className="phone-route-truck">
        <circle r="14" cy="1.6" fill="#000" opacity="0.16" />
        <circle r="13.2" fill="#fff" />
        <circle r="11.2" fill="var(--way)" />
        <g fill="#fff">
          <path d="M-7-3.8A1.2 1.2 0 0 1-5.8-5H.7A1.2 1.2 0 0 1 1.9-3.8V3H-7Z" />
          <path d="M2.9-2.5h2a1 1 0 0 1 .85.48L7.2.3a1 1 0 0 1 .15.52V3H2.9Z" />
        </g>
        <g fill="#fff" stroke="var(--way)" strokeWidth="1.2">
          <circle cx="-3.9" cy="3.2" r="2" />
          <circle cx="4.5" cy="3.2" r="2" />
        </g>
      </g>
    </svg>
  );
}
