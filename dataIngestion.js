import path from "path";
import { DocxLoader } from "@langchain/community/document_loaders/fs/docx";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { CheerioWebBaseLoader } from "@langchain/community/document_loaders/web/cheerio";

export const loader = async (source) => {
  if (!source) {
    throw new Error("Source is required to start the pipeline");
  }

  if (typeof source === "string") {
    if (source.startsWith("http")) {
      return loadWeb(source);
    } else {
      const extName = await path.extname(source.toLowerCase());

      switch (extName) {
        case ".pdf":
          return loadPDF(source);
        case ".docx":
          return loadDocx(source);
        default:
          throw new Error("Only PDF and docx are supported");
      }
    }
  }


  throw new Error("Invalid Source Type!");
};

const loadPDF = async (source) => {
  const loader = new PDFLoader(source);
  const docs = await loader.load();
  return docs;
};
const loadDocx = async (source) => {
  const loader = new DocxLoader(source);
  const docs = await loader.load();
  return docs;
};
const loadWeb = async (source) => {
  const loader = new CheerioWebBaseLoader(source);
  const docs = await loader.load();
  return docs;
};
