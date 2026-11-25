
import requests
from math import radians, sin, cos, sqrt, atan2
from django.conf import settings


ORS_API_URL = (
    "https://api.heigit.org/openrouteservice/v2/directions"
)

MAX_SEGMENT_KM = 35


class AlternativeRouteLimitError(Exception):
    pass


def calculate_distance_km(point1, point2):
    lat1, lon1 = point1
    lat2, lon2 = point2

    earth_radius = 6371

    lat1 = radians(lat1)
    lat2 = radians(lat2)

    dlat = lat2 - lat1
    dlon = radians(lon2 - lon1)

    a = (
        sin(dlat / 2) ** 2
        + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    )

    c = 2 * atan2(sqrt(a), sqrt(1 - a))

    return earth_radius * c


def interpolate_point(point1, point2, fraction):
    lat = point1[0] + (point2[0] - point1[0]) * fraction
    lon = point1[1] + (point2[1] - point1[1]) * fraction

    return (lat, lon)


def split_route_into_segments(coordinates):
    segments = []
    current_segment = [coordinates[0]]
    current_distance = 0

    for index in range(1, len(coordinates)):
        start = coordinates[index - 1]
        end = coordinates[index]

        segment_distance = calculate_distance_km(start, end)

        if segment_distance == 0:
            continue

        while current_distance + segment_distance >= MAX_SEGMENT_KM:
            remaining_distance = MAX_SEGMENT_KM - current_distance

            fraction = remaining_distance / segment_distance

            boundary = interpolate_point(
                start,
                end,
                fraction
            )

            current_segment.append(boundary)
            segments.append(current_segment)

            current_segment = [boundary]
            start = boundary

            segment_distance = calculate_distance_km(
                start,
                end
            )

            current_distance = 0

            if segment_distance == 0:
                break

        if segment_distance > 0:
            current_segment.append(end)
            current_distance += segment_distance

    if len(current_segment) >= 2:
        segments.append(current_segment)

    return segments


def request_ors_routes(coordinates, headers, alternatives=True):
    url = f"{ORS_API_URL}/driving-hgv/geojson"

    body = {
        "coordinates": [
    [coordinates[0][1], coordinates[0][0]],
    [coordinates[-1][1], coordinates[-1][0]]
],
        "instructions": False
    }

    if alternatives:
        body["alternative_routes"] = {
            "target_count": 3,
            "share_factor": 0.8,
            "weight_factor": 2
        }

    response = requests.post(
        url,
        json=body,
        headers=headers,
        timeout=60
    )

    if response.status_code != 200:
        error_text = response.text

        is_alternative_limit = (
            "2004" in error_text
            or (
                "100000" in error_text
                and "alternative" in error_text.lower()
            )
        )

        if alternatives and is_alternative_limit:
            raise AlternativeRouteLimitError(error_text)

        raise ValueError(
            f"OpenRouteService Error {response.status_code}: "
            f"{error_text}"
        )

    features = response.json().get("features", [])

    if not features:
        raise ValueError("No routes were returned by the API")

    return features


def parse_routes(features):
    routes = []

    for feature in features:
        coordinates = feature["geometry"]["coordinates"]
        summary = feature["properties"]["summary"]

        route_coordinates = [
            (latitude, longitude)
            for longitude, latitude in coordinates
        ]

        routes.append({
            "coordinates": route_coordinates,
            "distance_miles": round(
                summary["distance"] / 1609.344, 2
            ),
            "duration_minutes": round(
                summary["duration"] / 60, 2
            )
        })

    return routes


def combine_segments(segment_options, alternative_index):
    combined_coordinates = []
    total_distance = 0
    total_duration = 0

    for options in segment_options:
        selected_index = min(
            alternative_index,
            len(options) - 1
        )

        route = options[selected_index]
        coordinates = route["coordinates"]

        if not combined_coordinates:
            combined_coordinates.extend(coordinates)
        else:
            # Avoid repeating the shared section endpoint.
            combined_coordinates.extend(coordinates[1:])

        total_distance += route["distance_miles"]
        total_duration += route["duration_minutes"]

    return {
        "coordinates": combined_coordinates,
        "distance_miles": round(total_distance, 2),
        "duration_minutes": round(total_duration, 2)
    }


def get_segmented_routes(base_route, headers):
    segments = split_route_into_segments(
        base_route["coordinates"]
    )

    segment_options = []

    for index, segment in enumerate(segments):
        print(
            f"Requesting alternatives for section "
            f"{index + 1} of {len(segments)}..."
        )

        try:
            features = request_ors_routes(
                segment,
                headers,
                alternatives=True
            )

        except AlternativeRouteLimitError:
            # Retry this section as a standard route.
            features = request_ors_routes(
                segment,
                headers,
                alternatives=False
            )

        options = parse_routes(features)
        segment_options.append(options)

    candidates = [base_route]

    # Build two more complete route combinations.
    for alternative_index in [1, 2]:
        candidate = combine_segments(
            segment_options,
            alternative_index
        )

        candidates.append(candidate)

    # Remove duplicate complete routes.
    unique_routes = []
    seen_routes = set()

    for route in candidates:
        coordinates = route["coordinates"]

        signature = tuple(
            (
                round(point[0], 4),
                round(point[1], 4)
            )
            for point in coordinates[::max(1, len(coordinates) // 100)]
        )

        if signature in seen_routes:
            continue

        seen_routes.add(signature)
        unique_routes.append(route)

    # Give the final routes their display names.
    for index, route in enumerate(unique_routes):
        route["name"] = f"Route {index + 1}"

    return unique_routes


def get_alternative_routes(
    origin_lat,
    origin_lon,
    destination_lat,
    destination_lon
):
    api_key = settings.ORS_API_KEY

    if not api_key:
        raise ValueError("OpenRouteService API key is missing")

    headers = {
        "Authorization": api_key,
        "Content-Type": "application/json"
    }

    coordinates = [
        (origin_lat, origin_lon),
        (destination_lat, destination_lon)
    ]

    try:
        try:
            features = request_ors_routes(
                coordinates,
                headers,
                alternatives=True
            )

            routes = parse_routes(features)

            for index, route in enumerate(routes):
                route["name"] = f"Route {index + 1}"

            return routes

        except AlternativeRouteLimitError:
            print(
                "Long journey detected. "
                "Generating segmented route alternatives..."
            )

            # First obtain one complete standard route.
            features = request_ors_routes(
                coordinates,
                headers,
                alternatives=False
            )

            base_routes = parse_routes(features)
            base_route = base_routes[0]

            return get_segmented_routes(
                base_route,
                headers
            )

    except requests.RequestException as error:
        raise ValueError(
            f"Routing API request failed: {error}"
        ) from error
