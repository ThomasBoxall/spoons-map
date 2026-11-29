// Spoons Map - Map Page JS
// Co-Authored with Gemini


// data handling
const [venueResponse, visitsResponse] = await Promise.all([
	fetch('./venue_data.json'),
	fetch('./visits.json')
]);

if (!venueResponse.ok || !visitsResponse.ok) {
	console.error('Failed to load JSON data', venueResponse.status, visitsResponse.status);
}

const venueData = await venueResponse.json();
const visitsData = await visitsResponse.json();

const venues = Array.isArray(venueData) ? venueData : (venueData?.venues ?? []);
const visitedList = Array.isArray(visitsData?.visited) ? visitsData.visited : [];

const visitedByRef = new Map();
for (const entry of visitedList) {
	if (entry?.venueRef !== undefined && !visitedByRef.has(entry.venueRef)) {
		visitedByRef.set(entry.venueRef, entry);
	}
}

// map management
const map = new L.Map('map').setView([52, -1.5], 8);

// This uses an API key restricted to referring from https://spoons.thomasboxall.net
// https://dashboard.basemaps.carto.com/signin
new L.TileLayer('https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png?key=cb1_5dn7_1_61cd0896b86be713300d10e5', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors,© <a href="https://carto.com/attribution/">CARTO</a>'
}).addTo(map);



function createClusterIcon(cluster, variant) {
	const count = cluster.getChildCount();
	const size = count < 10 ? 34 : count < 100 ? 40 : 46;

	return new L.DivIcon({
		className: 'venue-cluster-icon',
		html: `<div class="cluster-badge cluster-badge--${variant}" style="width:${size}px;height:${size}px;">${count}</div>`,
		iconSize: [size, size],
		iconAnchor: [size / 2, size / 2]
	});
}

const visitedCluster = new L.MarkerClusterGroup({
	iconCreateFunction: (cluster) => createClusterIcon(cluster, 'visited')
});

const unvisitedCluster = new L.MarkerClusterGroup({
	iconCreateFunction: (cluster) => createClusterIcon(cluster, 'unvisited')
});

const visitedMarkers = [];
const unvisitedMarkers = [];

for (const venue of venues) {
	if (typeof venue.lat !== 'number' || typeof venue.long !== 'number') continue;

	const venueKey = venue.venueRef ?? venue.id;
	const visitInfo = visitedByRef.get(venueKey);
	const isVisited = Boolean(visitInfo);

	const icon = new L.DivIcon({
		className: 'venue-marker-icon',
		html: `<div class="venue-pin ${isVisited ? 'venue-pin--visited' : 'venue-pin--unvisited'}"></div>`,
		iconSize: [16, 16],
		iconAnchor: [8, 8]
	});

	const marker = new L.Marker([venue.lat, venue.long], { icon });
	const enrichedVenue = { ...venue, isVisited, visitInfo };

	marker.on('click', () => {
		openVenuePane(enrichedVenue);
	});

	if (isVisited) {
		visitedMarkers.push(marker);
	} else {
		unvisitedMarkers.push(marker);
	}
}

visitedCluster.addLayers(visitedMarkers);
unvisitedCluster.addLayers(unvisitedMarkers);

map.addLayer(unvisitedCluster);
map.addLayer(visitedCluster);

// info card generation
function newInfoCard(titleStr, bodyHTML){
	let card = document.createElement('div');
	card.classList.add('info-card');

	let cardTitle = document.createElement('h3');
	cardTitle.classList.add('info-card__title');
	cardTitle.innerHTML = titleStr;

	let cardBody = document.createElement('div');
	cardBody.classList.add('info-card__body');
	cardBody.innerHTML = bodyHTML;

	card.appendChild(cardTitle);
	card.appendChild(cardBody);

	return card;
}

// venuepane management

const detailPane = document.getElementById('detail-pane');
const paneTitle = document.getElementById('pane-title');
const paneBody = document.getElementById('pane-body');
const paneClose = document.getElementById('pane-close');

function openVenuePane(venue) {
	console.log(venue);
	paneTitle.textContent = venue.name ?? 'Untitled Venue';

	// Clear previous content safely
	paneBody.innerHTML = '';

	// setup for info cards
	let paneBodyCardContainer = document.createElement('div');
	paneBodyCardContainer.classList.add('info-cards');

	// venue status card
	paneBodyCardContainer.appendChild(newInfoCard('Status', venue.status));
	
	// address card
	let addr = ""
	if (venue.addr.line1){addr+= `<p>${venue.addr.line1}</p>`;}
	if (venue.addr.line2){addr+= `<p>${venue.addr.line2}</p>`;}
	if (venue.addr.line3){addr+= `<p>${venue.addr.line3}</p>`;}
	if (venue.addr.town){addr+= `<p>${venue.addr.town}</p>`;}
	if (venue.addr.county){addr+= `<p>${venue.addr.county}</p>`;}
	if (venue.addr.postcode){addr+= `<p>${venue.addr.postcode}</p>`;}
	paneBodyCardContainer.appendChild(newInfoCard('Address', addr));

	// venue visited state
	let visitState = ""
	if(venue.isVisited){
		visitState = `Yes (${venue.visitInfo.date})`;
	} else{
		visitState = "Not yet";
	}
	paneBodyCardContainer.appendChild(newInfoCard('Visited', visitState));


	paneBody.appendChild(paneBodyCardContainer);

	detailPane.classList.add('is-open');
	detailPane.setAttribute('aria-hidden', 'false');
}

function closeVenuePane() {
	detailPane.classList.remove('is-open');
	detailPane.setAttribute('aria-hidden', 'true');
}

paneClose.addEventListener('click', closeVenuePane);
document.addEventListener('keydown', (e) => {
	if (e.key === 'Escape') closeVenuePane();
});

// Close pane when clicking empty space on the map
map.on('click', closeVenuePane);

