"use client";
import { useEffect, useState } from "react";
import { uid } from "@/lib/id";
import { compress, idb, photos } from "./blobs";

export async function savePhoto(blob: Blob): Promise<string> {
  const id = uid("p_");
  const small = await compress(blob, 1080, "image/jpeg", 0.85);
  await idb.set(id, small, photos());
  return id;
}

export const getPhoto = (id: string) => idb.get<Blob>(id, photos());

export function usePhotoUrl(id?: string) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!id) return;
    let u: string | undefined;
    getPhoto(id).then((b) => { if (b) { u = URL.createObjectURL(b); setUrl(u); } });
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [id]);
  return url;
}
