"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { DocumentRecord } from "@/types/database";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export async function getClientDocuments(clientId: string): Promise<{
  data: DocumentRecord[] | null;
  error: string | null;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("documents")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });

    if (error) {
      return { data: null, error: error.message };
    }
    return { data: (data as DocumentRecord[]) || [], error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "Failed to load documents",
    };
  }
}

export async function uploadKycDocument(formData: FormData): Promise<{
  success: boolean;
  message: string;
  signedUrl?: string;
  docType?: string;
}> {
  const clientId = String(formData.get("client_id") || "").trim();
  const docType = String(formData.get("doc_type") || "").trim();
  const file = formData.get("file");

  if (!clientId || !docType) {
    return { success: false, message: "Client ID and document type are required." };
  }

  if (!(file instanceof File) || file.size === 0) {
    return { success: false, message: "Please select or capture a file to upload." };
  }

  if (file.size > MAX_FILE_SIZE) {
    return { success: false, message: "File exceeds the 5MB size limit." };
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return {
      success: false,
      message: "Unsupported file type. Upload JPEG, PNG, WebP, or PDF.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, message: "You must be signed in to upload documents." };
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "capture.jpg";
    const storagePath = `${clientId}/${Date.now()}-${safeName}`;
    const bytes = await file.arrayBuffer();

    const { error: uploadError } = await supabase.storage
      .from("kyc-documents")
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return { success: false, message: `Upload failed: ${uploadError.message}` };
    }

    const { error: insertError } = await supabase.from("documents").insert({
      client_id: clientId,
      doc_type: docType,
      file_path: storagePath,
      uploaded_by: user.id,
    });

    if (insertError) {
      return { success: false, message: insertError.message };
    }

    // If this is the client's passport photo, save it as primary KYC photo on clients table
    if (docType === "photo") {
      await supabase
        .from("clients")
        .update({ photo_path: storagePath })
        .eq("id", clientId);
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "kyc_document_uploaded",
      entity_type: "client",
      entity_id: clientId,
      details: { doc_type: docType, file_path: storagePath },
    });

    const signedUrl = await getDocumentSignedUrl(storagePath);

    revalidatePath(`/dashboard/clients/${clientId}`);
    revalidatePath("/dashboard/clients");

    return {
      success: true,
      message: "Document uploaded successfully.",
      signedUrl: signedUrl || undefined,
      docType,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to upload document",
    };
  }
}

export async function getDocumentSignedUrl(filePath: string): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from("kyc-documents")
      .createSignedUrl(filePath, 600);
    if (error || !data?.signedUrl) {
      return null;
    }
    return data.signedUrl;
  } catch {
    return null;
  }
}
