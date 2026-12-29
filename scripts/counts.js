// How many SVGs the collection has, for the intro video and the Product Hunt
// gallery.

// Every current SVG: logos, stacked ones too, icons and tails, each in color,
// mono and dark. An airline that borrows another's marks (`marks`, or only its
// `marks_types`) adds none, and older logos and the alliances' marks aren't
// counted.
const borrows = (a, type) =>
    a.marks && (!a.marks_types || a.marks_types.includes(type))
const svgCount = (airlines) =>
    airlines.flatMap((a) =>
        ['logo', 'logo-stacked', 'icon', 'tail']
            .filter((type) => !borrows(a, type))
            .flatMap((type) =>
                ['color', 'mono', 'dark'].filter((v) => a.assets[type]?.[v]),
            ),
    ).length

// Rounded down to a hundred, e.g. "1,300+", and one sum: beside the airlines,
// a count per type would read as marks missing.
export const svgLabel = (airlines) =>
    `${(Math.floor(svgCount(airlines) / 100) * 100).toLocaleString('en-US')}+`
