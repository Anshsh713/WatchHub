// "2027-01-03" -> "3 Jan 2027"
export const formatDate = (value) => {
  const date = new Date(`${String(value || "").slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-GB", {
        day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
      });
};
