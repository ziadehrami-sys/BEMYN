# What photos can and cannot tell us (2026-12-07)

**Rule:** a photo is supporting evidence, never the decider. Anything she states plainly ("my hair is curly") outranks a photo for that reading (`computeState` drops photo and Perfect Corp evidence for a reading that has a confirmed statement). Photos are read for **curl pattern only** (`PHOTO_DIMS = ['texture']` in `src/lib/ai/photos.ts`).

| Reading | From ordinary phone photos? | Evidence | Used by bemyn |
|---|---|---|---|
| Texture / curl pattern | Yes, as support | Perfect Corp AI Hair Type Detection: commercial API. It needs 3 photos (front, left 45°, right 45°) of 320–4096 px each, and the vendor says it was trained on 7,000+ images, mapping 10 curl shapes into 9 types. No independent validation has been published. [Docs](https://docs.perfectcorp.com/reference/ai_hair_type_detection) · [Product page](https://yce.perfectcorp.com/ai-api/products/ai-hair-type-detection-api). A general vision model (Claude) reading curl shape from her photos is also possible, and also unvalidated. | Yes: `texture` evidence at reduced reliability (Perfect Corp 0.9 in `settings.reliability`) |
| Hair region only | Yes | MediaPipe Hair Segmenter, Apache 2.0. Returns a hair/background mask for one person in a selfie. It is made for AR recolouring and classifies nothing. [Model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20-%20Hair%20Segmentation.pdf) · [Guide](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) | Not used. A possible future crop-and-quality check before upload |
| Strand thickness | No | The validated method uses a smartphone **with a dermatoscope lens** (magnified trichoscopy). It was tested against manual trichometry on 50 scalps and was equivalent within a 20% margin (Majd et al., *Skin Res Technol* 2021;27(6):1128–34). [Record](https://open.library.ubc.ca/cIRcle/collections/42591/items/1.0402433). Ordinary phone photos cannot resolve shaft diameter. | No: asked in the questions |
| Scalp oiliness | No | The only image data found are microscope scalp datasets, community-labelled (Roboflow, CC BY) and unvalidated. | No: asked |
| Porosity | No | Measured in labs: gas sorption (Hessefort et al., *J Cosmet Sci* 2008;59:303–15, [PubMed](https://pubmed.ncbi.nlm.nih.gov/18818850/)) and SEM or optical cross-sections of cut fibres ([IFSCC 2025](https://ifscc.org/news/development-of-a-methodology-to-evaluate-internal-hair-porosity-using-scanning-electron-microscopy-webinar-6-august/)). There is no photo method. | No: asked. Never inferred from a treatment or from frizz |
| Damage | No | The same lab methods (SEM, tensile tests). A photo shows frizz or colour, not internal damage. | No: asked, plus the one treatment follow-up |

## Capture conditions (shown to her)
Natural daylight, hair down and dry, no product, phone at arm's length. Front plus both sides, when Perfect Corp is on. The browser warns on dark or blurry photos before upload.

## Still needed before relying on photos
1. A Perfect Corp contract and API key, plus a check on **our** customers: 50 or more women with a stylist's curl reading, including hijabi and Levantine hair types. Compare the API's texture reading to the stylist's and keep the reliability weight only if agreement is ≥ 85%.
2. Consent and retention are already in place (private storage, `retention_days`, optional training consent).
