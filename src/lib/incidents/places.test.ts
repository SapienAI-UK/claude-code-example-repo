import { describe, expect, it } from "vitest";
import { findPlaces } from "./places";

describe("findPlaces", () => {
  it("finds the station in typical TfL wording", () => {
    expect(findPlaces("Severe delays due to a signal failure at Baker Street.")).toEqual([
      "Baker Street",
    ]);
    expect(
      findPlaces("METROPOLITAN LINE: Minor delays due to an earlier faulty train at Finchley Road."),
    ).toEqual(["Finchley Road"]);
  });

  it("returns both stations when a reason names a section", () => {
    expect(
      findPlaces("Part closure due to planned engineering works between Baker Street and Finchley Road."),
    ).toEqual(expect.arrayContaining(["Baker Street", "Finchley Road"]));
  });

  it("folds spelling differences into one name", () => {
    const names = [
      "Signal failure at King's Cross St. Pancras.",
      "Signal failure at Kings Cross St Pancras.",
      "Signal failure at King’s Cross.",
      "Signal failure at KING'S CROSS ST. PANCRAS.",
    ].map(findPlaces);
    for (const found of names) expect(found).toEqual(["King's Cross St. Pancras"]);
    expect(findPlaces("Fire alert at Elephant and Castle.")).toEqual(["Elephant & Castle"]);
  });

  it("prefers the longer station name", () => {
    expect(findPlaces("Customer incident at Euston Square.")).toEqual(["Euston Square"]);
    expect(findPlaces("Track fault near Aldgate East.")).toEqual(["Aldgate East"]);
  });

  it("does not mistake line names or other words for stations", () => {
    expect(findPlaces("Victoria Line: Minor delays due to train cancellations.")).toEqual([]);
    expect(findPlaces("Waterloo & City line: Reduced service.")).toEqual([]);
    expect(findPlaces("Hammersmith & City Line: Severe delays.")).toEqual([]);
    expect(findPlaces("Reduced service due to the bank holiday.")).toEqual([]);
    expect(findPlaces("Minor delays at Embankment.")).toEqual(["Embankment"]);
  });

  it("finds the station even when the reason also names a line", () => {
    expect(
      findPlaces("Minor delays on the Circle due to an earlier signal failure at Victoria on the District."),
    ).toEqual(["Victoria"]);
  });

  it("returns nothing when no known station is named", () => {
    expect(findPlaces("Reduced service due to train crew availability.")).toEqual([]);
    expect(findPlaces(null)).toEqual([]);
  });
});
