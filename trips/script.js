const tripsListEl = document.getElementById('trips-list');

function extractVenuesArray(rawVenues) {
	if (Array.isArray(rawVenues)) return rawVenues;
	if (Array.isArray(rawVenues?.venues)) return rawVenues.venues;
	if (Array.isArray(rawVenues?.data)) return rawVenues.data;
	return [];
}


function getTrips (visitsData) {
	const visited = Array.isArray(visitsData?.visited) ? visitsData.visited : [];

	const visitsByTrip = new Map();

	for (const entry of visited) {
		if (entry?.trip) {
			visitsByTrip.set(entry.trip, (visitsByTrip.get(entry.trip) ?? 0) + 1);
		}
	}

	return visitsByTrip;
}

function formatDate(dateStr) {
	if (!dateStr) return null;
	const parsed = new Date(`${dateStr}T00:00:00`);
	if (Number.isNaN(parsed.getTime())) return dateStr;
	return new Intl.DateTimeFormat('en-GB', {
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	}).format(parsed);
}

function formatDateRange(dateFrom, dateTo) {
	const start = formatDate(dateFrom);
	const end = formatDate(dateTo);
	if (start && end) return dateFrom === dateTo ? start : `${start} – ${end}`;
	return start || end || 'Dates TBC';
}

function renderTrips(trips, visitsByTrip, visited, venuesList) {
	tripsListEl.innerHTML = '';

	const sorted = [...trips].sort((a, b) =>
		String(b.dateFrom ?? '').localeCompare(String(a.dateFrom ?? ''))
	);

	if (sorted.length === 0) {
		const msg = document.createElement('p');
		msg.className = 'status-msg';
		msg.textContent = 'No trips recorded yet.';
		tripsListEl.appendChild(msg);
		return;
	}

	const frag = document.createDocumentFragment();
	for (const trip of sorted) {
		// get pubs in trips
		const includedPubs = visited.filter(x => (x.trip == trip.id));
		const venueByRef = new Map(venuesList.map(v => [v.venueRef, v.name]));
		const pubNames = includedPubs
			.map(pub => venueByRef.get(pub.venueRef))
			.filter(Boolean);

		const article = document.createElement('article');
		article.className = 'trip-card';

		const top = document.createElement('div');
		top.className = 'trip-card__top';

		const title = document.createElement('h3');
		title.className = 'trip-card__location';
		title.textContent = trip.location || trip.id || 'Untitled Trip';

		const dates = document.createElement('span');
		dates.className = 'trip-card__dates';
		dates.textContent = formatDateRange(trip.dateFrom, trip.dateTo);

		top.append(title, dates);

		const count = visitsByTrip.get(trip.id) ?? 0;
		const submeta = document.createElement('p');
		submeta.className = 'trip-card__submeta';
		const countText = count === 1 ? '1 pub visited' : `${count} pubs visited`;
		submeta.textContent = trip.id ? `${countText} · ${trip.id}` : countText;

		article.append(top, submeta);

		if (trip.description) {
			const desc = document.createElement('p');
			desc.className = 'trip-card__desc';
			desc.textContent = trip.description;
			article.appendChild(desc);
		}

		// build and append details for pubs visited

		const details = document.createElement('details');
		details.className = 'trip-card__details'
		const summary = document.createElement('summary')
		summary.textContent = 'Pubs visited';
		details.appendChild(summary);
		const sumVenueList = document.createElement('ul');
		for (const visitedPub of pubNames){
			const singlePub = document.createElement('li');
			singlePub.textContent = visitedPub;
			sumVenueList.appendChild(singlePub);
		}
		details.appendChild(sumVenueList);
		article.appendChild(details);
		

		frag.appendChild(article);
	}

	tripsListEl.appendChild(frag);
}

async function init() {
	try {
		const [visitsRes, venuesRes] = await Promise.all([
			fetch('/visits.json'),
			fetch('/venue_data.json').catch(() => null)
		]);

		if (!visitsRes.ok) {
			throw new Error(`visits.json HTTP ${visitsRes.status}`);
		}

		const visitsData = await visitsRes.json();

		let rawVenues = null;
		let venuesList = [];
		if (venuesRes?.ok) {
			rawVenues = await venuesRes.json();
			venuesList = extractVenuesArray(rawVenues);
		}

		const tripSummary = getTrips(visitsData);
		renderTrips(Array.isArray(visitsData?.trips) ? visitsData.trips : [], tripSummary, visitsData.visited, venuesList);
	} catch (err) {
		console.error('Error loading trips:', err);
		tripsListEl.innerHTML = '<p class="status-msg">Could not load trips data.</p>';
	}
}

init();