// =====================================================================
//  NAVIGATION: the tab bar at the bottom (Home, Notes, Daily, Trips).
//  Everything is on one page. Tapping a tab just shows that view and
//  hides the others, so switching is instant and nothing reloads.
// =====================================================================

function showView(name) {
  // Show the chosen view, hide the rest
  for (const view of document.querySelectorAll(".view")) {
    view.classList.toggle("hidden", view.id !== `view-${name}`);
  }
  // Highlight the chosen tab
  for (const tab of document.querySelectorAll(".tab")) {
    const isChosen = tab.dataset.view === name;
    tab.classList.toggle("active", isChosen);
    if (isChosen) tab.setAttribute("aria-current", "page"); // tells screen readers which tab is open
    else tab.removeAttribute("aria-current");
  }
  window.scrollTo(0, 0); // start each view at the top

  if (name === "trips") loadTrips(); // fresh list every time you open Trips
  if (name === "daily") loadDaily(); // and fresh photos every time you open Daily
}

// When a tab is tapped, show its view (each tab says which, in data-view)
for (const tab of document.querySelectorAll(".tab")) {
  tab.addEventListener("click", () => showView(tab.dataset.view));
}

showView("home"); // the app always opens on Home
