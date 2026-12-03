import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import {
  addUserDocuments,
  getUserDocuments,
  removeUserDocument,
  searchDocumentCatalog,
} from "../services/documentService.js";

export const documentsRouter = Router();

documentsRouter.get("/documents/catalog", async (req, res, next) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;

    const catalog = await searchDocumentCatalog({ q, category });
    res.json(catalog);
  } catch (err) {
    next(err);
  }
});

documentsRouter.get("/documents/my", requireAuth, async (req, res, next) => {
  try {
    const documents = await getUserDocuments(req.user!.id);
    res.json({ documents });
  } catch (err) {
    next(err);
  }
});

const AddDocsSchema = z.object({
  documents: z
    .array(
      z.object({
        docKey: z.string().trim().min(1).max(160),
        docLabel: z.string().trim().min(1).max(160),
        isCustom: z.boolean().optional(),
      })
    )
    .min(1)
    .max(50),
});

documentsRouter.post("/documents/my", requireAuth, async (req, res, next) => {
  try {
    const parsed = AddDocsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid document payload" });
      return;
    }

    const documents = await addUserDocuments(req.user!.id, parsed.data.documents);
    res.json({ documents });
  } catch (err) {
    next(err);
  }
});

documentsRouter.delete("/documents/my/:docKey", requireAuth, async (req, res, next) => {
  try {
    const rawKey = Array.isArray(req.params.docKey)
      ? req.params.docKey[0]
      : req.params.docKey;
    const docKey = decodeURIComponent(rawKey);
    const documents = await removeUserDocument(req.user!.id, docKey);
    res.json({ documents });
  } catch (err) {
    next(err);
  }
});
