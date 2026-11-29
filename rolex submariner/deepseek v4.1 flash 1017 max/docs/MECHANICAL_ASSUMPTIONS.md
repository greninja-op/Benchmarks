# Mechanical assumptions & fidelity notes

The product is the **Rolex Submariner Date, reference 126613LB**: 41 mm Oyster case in
Oystersteel and 18 ct yellow gold ("yellow Rolesor"), blue Cerachrom bezel insert with gold
graduations, blue sunray dial, sapphire crystal with Cyclops lens, Oyster bracelet with
Oysterlock clasp and Glidelock extension, calibre 3235, approximately 70-hour power reserve,
300 m / 1,000 ft water resistance.

This document separates **verified product facts** from **representative approximations** so
that no claim of manufacturer CAD fidelity is made.

## Verified product facts used as constraints

- Case diameter 41 mm; lug-to-lug ≈ 47.6 mm; thickness ≈ 12.5 mm; lug width 21 mm (published
  specifications and independent measurements).
- One persistent watch; all geometry in metres with the case diameter as 0.041 units.
- Calibre 3235: automatic, 28,800 vph (4 Hz, eight beats per second), ≈ 70 h power reserve,
  31 jewels, bidirectional perpetual rotor, Chronergy escapement, Parachrom hairspring.
- Triplock screw-down crown; screw-down caseback; 300 m / 1,000 ft rating.
- Dial layout: sweet-spot text `ROLEX` / `OYSTER PERPETUAL DATE` above centre,
  `SUBMARINER` / `1000ft = 300m` / `SUPERLATIVE CHRONOMETER` / `OFFICIALLY CERTIFIED` below,
  `SWISS MADE` at the lower edge; applied gold markers with Chromalight inserts (triangle at 12,
  batons at 6 and 9, round plots elsewhere), instantaneous date at 3 with Cyclops.
- Oyster bracelet: three-piece links, polished yellow-gold centre links, brushed Oystersteel
  outer links, screwed links, solid end links, Oysterlock folding safety clasp with Glidelock.

## Deliberate approximations

### 1. Movement geometry
The movement is a **representative visual approximation**, not a calibre-3235 manufacturing
drawing. Tooth counts, wheel diameters, bridge silhouettes, jewel positions and the automatic
module layout are plausible and internally consistent (wheel pitches are matched, arbors are
z-staggered like a stacked train), but they are not measured from a movement. The calendar work
carries no printed date numerals because the visible date wheel is owned by the dial assembly.
No battery, circuit board, quartz resonator or other non-mechanical component exists anywhere
in the model. Approximations are documented in the `Movement.tsx` file header.

### 2. Cyclops date magnification
True 2.5× paraxial magnification of the date through a plano-convex lens requires ray tracing
through the lens volume. A rasteriser cannot do that with screen-space transmission. The
implementation therefore uses:

1. a real transmissive plano-convex Cyclops lens (IOR 1.76) with its own highlights, distortion
   and Fresnel response, and
2. a **lens-mapping virtual-image plane** underneath it. The plane's shader samples the same
   *rotating date-wheel texture* through a 2.5× magnification transform and masks the date window,
   so the magnified date indexes with the wheel and is not a pre-enlarged decal.

This is the closest technically credible solution inside a real-time WebGL budget and is
declared as an optical approximation, not refraction simulation.

### 3. Crown thread travel
Thread pitch and axial travel are illustrative; the crown unscrews with a rotation + axial
translation on its local +X axis and seats exactly at zero before the dive. The sequence order
(unscrew → pull → hack seconds → set hands → push → screw down) follows the brief and real
Triplock behaviour.

### 4. Unidirectional bezel reset
The bezel is rotated counterclockwise in three 6° mechanical clicks during the demonstration.
A real unidirectional bezel cannot be rotated backward to reset; the model returns it to the
12-o'clock alignment while the bezel re-seats during reassembly (p ≈ 0.553–0.578), i.e. while it
is a separated component and the alignment is not being presented as a user-accessible rotation.

### 5. Bracelet closure and clasp
The bracelet is modelled as a **closed loop** around an invisible wrist (the brief requires a
"complete closed bracelet" in the pre-dive/finale frames). Link shells are procedurally
generated and instanced, with shaped end links and a detailed Oysterlock clasp. The clasp's
coronet is simplified extruded geometry. The loop can hinge open for the rear inspection so it
does not block the movement.

### 6. Bracelet material interpretation
The center links use a brushed-gold face with polished chamfers rather than a fully mirror-
polished face. This is a deliberate lighting decision: the authored studio environment has dark
gaps between softboxes, and a fully mirror-polished surface reads black in those gaps. The
chamfers remain polished gold.

### 7. Caseback engraving and movement finishing
The caseback engraving is a procedural canvas texture with a bump/alpha treatment; it is not
stamped tooling. Perlage and Côtes de Genève are procedural textures, not photographs.
Screw slots are shallow dark inserts (no CSG thread geometry).

### 8. Cyclops/date optical scale
The date aperture is sized from published photography ratios; small deviations from the physical
part are possible and are visually reviewed against the supplied reference imagery.

### 9. Bezel graduations
The insert graduation pattern follows the Submariner layout (60-minute scale, numerals at 10,
20, 30, 40 and 50, gold-filled minute graduations, luminous pip at 12). Exact stroke widths and
numeral type are re-drawn rather than licensed artwork.

### 10. Case geometry
The lug and crown-guard profiles are curve-lofted from researched proportions rather than a
manufacturer CAD model; the silhouette is checked from front, rear, side, three-quarter and
macro views.

## Timekeeping model

- The seconds hand advances in eight discrete steps per second (28,800 vph), including when the
  visitor stops scrolling; the elapsed-time clock is separate from the scroll timeline.
- Minute and hour hands are geared from the same display time, advancing continuously.
- Pulling the crown hacks the seconds (movement clock pauses). Turning the crown advances both
  minute and hour hands with the correct 12:1 relationship. Pushing the crown resumes from the
  new time.
- The date demonstration indexes the real date wheel through one 31st of a revolution per day;
  numerals are printed on the wheel geometry and never morph. The date does not change during
  ordinary timekeeping.
- All demonstration states are derived from the normalized scroll progress, so reverse scrolling
  and random seeks reproduce exactly the same mechanical state. Ambient time is not rewound
  (a real watch cannot be rewound by scrolling), but with the QA clock frozen the captures are
  fully deterministic.

## Deliberately absent

No batteries, electronic displays, circuit boards, LEDs, floating/unrelated geometry, glowing
directional arrows, static water photographs, thumbnails, image-sequence playback, Spline
embeds, or generic watch models.
