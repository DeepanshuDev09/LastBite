import React from "react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const INDIA_CENTER = [20.5937, 78.9629];

function MapCenter({ location, sellers }) {
  const map = useMap();
  React.useEffect(() => {
    if (location) {
      map.setView([location.latitude, location.longitude], 12);
    } else if (sellers.length === 1) {
      map.setView([sellers[0].latitude, sellers[0].longitude], 13);
    } else if (sellers.length > 1) {
      map.fitBounds(sellers.map((seller) => [seller.latitude, seller.longitude]), { padding: [30, 30] });
    }
  }, [location, map, sellers]);
  return null;
}

function groupBySeller(listings) {
  const sellers = new Map();
  listings.forEach((listing) => {
    if (listing.shop_latitude == null || listing.shop_longitude == null) return;
    const seller = sellers.get(listing.seller_id) ?? {
      id: listing.seller_id,
      name: listing.shop_name,
      latitude: listing.shop_latitude,
      longitude: listing.shop_longitude,
      listings: [],
    };
    seller.listings.push(listing);
    sellers.set(seller.id, seller);
  });
  return [...sellers.values()];
}

export default function AvailableFoodMap({ listings, customerLocation, listingPath }) {
  const mapDataKey = JSON.stringify(listings.map((listing) => [
    listing.id,
    listing.seller_id,
    listing.shop_name,
    listing.shop_latitude,
    listing.shop_longitude,
    listing.title,
  ]));
  const sellers = useMemo(() => groupBySeller(listings), [mapDataKey]);
  const center = customerLocation
    ? [customerLocation.latitude, customerLocation.longitude]
    : sellers.length
      ? [sellers[0].latitude, sellers[0].longitude]
      : INDIA_CENTER;

  return (
    <MapContainer className="available-food-map" center={center} zoom={sellers.length ? 11 : 5} scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapCenter location={customerLocation} sellers={sellers} />
      {sellers.map((seller) => (
        <Marker key={seller.id} position={[seller.latitude, seller.longitude]}>
          <Popup>
            <strong>{seller.name}</strong>
            <p>{seller.listings.length} available {seller.listings.length === 1 ? "listing" : "listings"}</p>
            <ul className="map-listings">
              {seller.listings.map((listing) => (
                <li key={listing.id}>
                  <Link to={`${listingPath}/${listing.id}`}>{listing.title}</Link>
                </li>
              ))}
            </ul>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${seller.latitude},${seller.longitude}`}
              target="_blank"
              rel="noreferrer"
            >
              Directions
            </a>
          </Popup>
        </Marker>
      ))}
      {customerLocation && (
        <CircleMarker
          center={[customerLocation.latitude, customerLocation.longitude]}
          radius={8}
          pathOptions={{ color: "#277da1", fillColor: "#277da1", fillOpacity: 0.8 }}
        />
      )}
    </MapContainer>
  );
}
