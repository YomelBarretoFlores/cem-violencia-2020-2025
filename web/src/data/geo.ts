import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import topologyJson from "./geo/peru-departments.topo.json";

export interface DepartmentProperties {
  name: string;
}
export type DepartmentShape = Feature<Polygon | MultiPolygon, DepartmentProperties>;

type DepartmentsTopology = Topology<{ departments: GeometryCollection<DepartmentProperties> }>;

let shapes: FeatureCollection<Polygon | MultiPolygon, DepartmentProperties> | undefined;

export function loadDepartmentShapes() {
  const topology = topologyJson as unknown as DepartmentsTopology;
  shapes ??= feature(topology, topology.objects.departments) as FeatureCollection<
    Polygon | MultiPolygon,
    DepartmentProperties
  >;
  return shapes;
}
