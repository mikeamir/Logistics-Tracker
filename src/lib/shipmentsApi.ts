import type { Database } from "@/types/database";
import {
  Shipment,
  ShipmentCategory,
  ShipmentDirection,
  ShipmentStatus,
} from "@/types/shipment";
import { getSupabaseClient } from "./supabase";

type ShipmentRow = Database["public"]["Tables"]["shipments"]["Row"];
type ShipmentInsert = Database["public"]["Tables"]["shipments"]["Insert"];

function rowToShipment(row: ShipmentRow): Shipment {
  return {
    id: row.id,
    reference: row.reference,
    direction: row.direction as ShipmentDirection,
    partner: row.partner,
    itemsSummary: row.items_summary,
    category: row.category as ShipmentCategory,
    carrier: row.carrier,
    origin: row.origin,
    destination: row.destination,
    plannedArrival: row.planned_arrival,
    actualOrEta: row.actual_or_eta,
    displayDate: row.display_date ?? undefined,
    status: row.status as ShipmentStatus,
    plannedCost: Number(row.planned_cost),
    actualCost: Number(row.actual_cost),
    delayReason: row.delay_reason ?? undefined,
    isUrgentPurchase: row.is_urgent_purchase,
  };
}

function shipmentToInsert(shipment: Shipment): ShipmentInsert {
  return {
    id: shipment.id,
    reference: shipment.reference,
    direction: shipment.direction,
    partner: shipment.partner,
    items_summary: shipment.itemsSummary,
    category: shipment.category,
    carrier: shipment.carrier,
    origin: shipment.origin,
    destination: shipment.destination,
    planned_arrival: shipment.plannedArrival,
    actual_or_eta: shipment.actualOrEta,
    display_date: shipment.displayDate || null,
    status: shipment.status,
    planned_cost: shipment.plannedCost,
    actual_cost: shipment.actualCost,
    delay_reason: shipment.delayReason || null,
    is_urgent_purchase: Boolean(shipment.isUrgentPurchase),
  };
}

export async function fetchShipments(): Promise<Shipment[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("shipments")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToShipment);
}

export async function createShipment(shipment: Shipment): Promise<Shipment> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("shipments")
    .insert(shipmentToInsert(shipment))
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToShipment(data);
}

export async function updateShipment(shipment: Shipment): Promise<Shipment> {
  const supabase = getSupabaseClient();
  const { id, ...fields } = shipmentToInsert(shipment);
  const { data, error } = await supabase
    .from("shipments")
    .update(fields)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToShipment(data);
}

export async function deleteShipment(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from("shipments").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function clearAllShipments(): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("shipments")
    .delete()
    .not("id", "is", null);
  if (error) throw new Error(error.message);
}

export async function replaceAllShipments(
  shipments: Shipment[]
): Promise<Shipment[]> {
  const supabase = getSupabaseClient();

  const deduped = Array.from(
    new Map(shipments.map((item) => [item.id, item])).values()
  );

  const { data: existing, error: fetchError } = await supabase
    .from("shipments")
    .select("id");
  if (fetchError) throw new Error(fetchError.message);

  if (deduped.length > 0) {
    const { error: upsertError } = await supabase
      .from("shipments")
      .upsert(deduped.map(shipmentToInsert), { onConflict: "id" });
    if (upsertError) throw new Error(upsertError.message);
  }

  const nextIds = new Set(deduped.map((s) => s.id));
  const staleIds = (existing ?? [])
    .map((row) => row.id)
    .filter((id) => !nextIds.has(id));

  if (staleIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("shipments")
      .delete()
      .in("id", staleIds);
    if (deleteError) throw new Error(deleteError.message);
  }

  return fetchShipments();
}
