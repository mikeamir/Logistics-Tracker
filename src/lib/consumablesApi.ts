import { ConsumableItem } from "@/types/consumable";
import type { Database } from "@/types/database";
import { getSupabaseClient } from "./supabase";

export const CONSUMABLE_IMAGES_BUCKET = "consumable-images";

type ConsumableRow = Database["public"]["Tables"]["consumables"]["Row"];
type ConsumableInsert = Database["public"]["Tables"]["consumables"]["Insert"];

function rowToConsumable(row: ConsumableRow): ConsumableItem {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    supplier: row.supplier,
    imageUrl: row.image_url ?? undefined,
    currentStock: Number(row.current_stock),
    dailyBurnRate: Number(row.daily_burn_rate),
    leadTimeDays: Number(row.lead_time_days),
    safetyBufferDays: Number(row.safety_buffer_days),
    unitCostSar: Number(row.unit_cost_sar),
    urgentFreightPremiumSar: Number(row.urgent_freight_premium_sar),
  };
}

function consumableToInsert(item: ConsumableItem): ConsumableInsert {
  return {
    id: item.id,
    sku: item.sku,
    name: item.name,
    supplier: item.supplier,
    image_url: item.imageUrl || null,
    current_stock: item.currentStock,
    daily_burn_rate: item.dailyBurnRate,
    lead_time_days: Math.round(item.leadTimeDays),
    safety_buffer_days: Math.round(item.safetyBufferDays),
    unit_cost_sar: item.unitCostSar,
    urgent_freight_premium_sar: item.urgentFreightPremiumSar,
  };
}

async function resizeImageToBlob(file: File): Promise<{
  blob: Blob;
  contentType: string;
  extension: string;
}> {
  if (file.type === "image/svg+xml") {
    return { blob: file, contentType: "image/svg+xml", extension: "svg" };
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxSide = 512;
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({
          blob: file,
          contentType: file.type || "image/jpeg",
          extension: file.name.split(".").pop()?.toLowerCase() || "jpg",
        });
        return;
      }
      const isTransparent =
        file.type === "image/png" || file.type === "image/webp";
      const targetType = isTransparent ? file.type : "image/jpeg";
      const targetExt = targetType === "image/png" ? "png" : targetType === "image/webp" ? "webp" : "jpg";
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Could not process image."));
            return;
          }
          resolve({ blob, contentType: targetType, extension: targetExt });
        },
        targetType,
        0.85
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Invalid image file."));
    };
    img.src = objectUrl;
  });
}

function getStoragePathFromPublicUrl(url: string): string | null {
  const marker = `/storage/v1/object/public/${CONSUMABLE_IMAGES_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = url.slice(idx + marker.length).split("?")[0];
  return rawPath ? decodeURIComponent(rawPath) : null;
}

export async function uploadConsumableImage(
  file: File,
  skuHint: string
): Promise<string> {
  const supabase = getSupabaseClient();
  const { blob, contentType, extension } = await resizeImageToBlob(file);

  const slug =
    skuHint
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "sku";
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const filePath = `uploads/${slug}-${uniqueSuffix}.${extension}`;

  const { error } = await supabase.storage
    .from(CONSUMABLE_IMAGES_BUCKET)
    .upload(filePath, blob, {
      contentType,
      upsert: false,
      cacheControl: "3600",
    });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage
    .from(CONSUMABLE_IMAGES_BUCKET)
    .getPublicUrl(filePath);

  return data.publicUrl;
}

export async function deleteConsumableImageByUrl(
  url?: string | null
): Promise<void> {
  if (!url) return;
  const path = getStoragePathFromPublicUrl(url);
  // Only delete user-uploaded assets, never shared sample SKU SVGs
  if (!path || !path.startsWith("uploads/")) return;

  const supabase = getSupabaseClient();
  await supabase.storage.from(CONSUMABLE_IMAGES_BUCKET).remove([path]);
}

export async function fetchConsumables(): Promise<ConsumableItem[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("consumables")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToConsumable);
}

export async function createConsumable(
  item: ConsumableItem
): Promise<ConsumableItem> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("consumables")
    .insert(consumableToInsert(item))
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToConsumable(data);
}

export async function updateConsumable(
  item: ConsumableItem
): Promise<ConsumableItem> {
  const supabase = getSupabaseClient();
  const { id, ...fields } = consumableToInsert(item);
  const { data, error } = await supabase
    .from("consumables")
    .update(fields)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToConsumable(data);
}

export async function deleteConsumable(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from("consumables").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function clearAllConsumables(): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("consumables")
    .delete()
    .not("id", "is", null);
  if (error) throw new Error(error.message);
}

export async function replaceAllConsumables(
  items: ConsumableItem[]
): Promise<ConsumableItem[]> {
  const supabase = getSupabaseClient();

  const deduped = Array.from(
    new Map(items.map((item) => [item.id, item])).values()
  );

  const { data: existing, error: fetchError } = await supabase
    .from("consumables")
    .select("id");
  if (fetchError) throw new Error(fetchError.message);

  if (deduped.length > 0) {
    const { error: upsertError } = await supabase
      .from("consumables")
      .upsert(deduped.map(consumableToInsert), { onConflict: "id" });
    if (upsertError) throw new Error(upsertError.message);
  }

  const nextIds = new Set(deduped.map((item) => item.id));
  const staleIds = (existing ?? [])
    .map((row) => row.id)
    .filter((id) => !nextIds.has(id));

  if (staleIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("consumables")
      .delete()
      .in("id", staleIds);
    if (deleteError) throw new Error(deleteError.message);
  }

  return fetchConsumables();
}
