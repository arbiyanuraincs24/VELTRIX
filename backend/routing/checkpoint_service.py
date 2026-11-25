
from math import radians, sin, cos, sqrt, atan2


def calculate_distance(point1, point2):
    lat1, lon1 = point1
    lat2, lon2 = point2

    earth_radius = 3958.8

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


def generate_checkpoints(route_coordinates, interval):
    if interval not in [10, 25, 50]:
        raise ValueError("Interval must be 10, 25, or 50 miles")

    if not route_coordinates or len(route_coordinates) < 2:
        raise ValueError("Route must contain at least two coordinates")

    checkpoints = []
    cumulative_distance = 0

    first_point = route_coordinates[0]

    checkpoints.append({
        "latitude": first_point[0],
        "longitude": first_point[1],
        "distance_miles": 0
    })

    next_checkpoint = interval

    for i in range(1, len(route_coordinates)):
        start = route_coordinates[i - 1]
        end = route_coordinates[i]

        segment_distance = calculate_distance(start, end)

        if segment_distance == 0:
            continue

        while cumulative_distance + segment_distance >= next_checkpoint:
            fraction = (
                next_checkpoint - cumulative_distance
            ) / segment_distance

            point = interpolate_point(start, end, fraction)

            checkpoints.append({
                "latitude": point[0],
                "longitude": point[1],
                "distance_miles": round(next_checkpoint, 2)
            })

            next_checkpoint += interval

        cumulative_distance += segment_distance

    last_point = route_coordinates[-1]

    if checkpoints[-1]["distance_miles"] < cumulative_distance:
        checkpoints.append({
            "latitude": last_point[0],
            "longitude": last_point[1],
            "distance_miles": round(cumulative_distance, 2)
        })

    return checkpoints
