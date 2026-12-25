# M3J — Industrial district and mill reveal

This single patch replaces the earlier M3J versions and starts at M3I b945b7a.
Preserve existing verification records in PROJECT_STATUS.md.

The campus now sits in a continuous industrial district. Additional mill halls, transport corridors, racks, cranes and distant utilities are static scenery. The original central building still opens on scroll. A single scale converts the production floor, the machine anchors and the final camera from line coordinates into campus coordinates. The operating line sits between stock storage, crane bays and the transfer aisle. The end view looks along the hall before Take control moves in to the interactive line.

On the desktop overview, Present switches to the Mill floor, Full line and Coiling cameras. Exit view or Escape restores the dashboard. The extra colour pass only runs during presentation, up to nine million pixels.

Production build passed with the existing chunk-size warning. 39 unit tests passed including the new fit check. Before integration, verify the animated roof opening, reverse scroll, handover, all existing browser suites, phone layout and hardware performance. Check GPU timings separately for presentation because its final draw is a fullscreen quad.
