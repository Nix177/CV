#!/usr/bin/env node
import { promises as fs } from 'fs';
import path from 'path';
import { parse, elements, attr } from './html.mjs';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

const { redirects, rewrites } = JSON.parse(await fs.readFile('vercel.json','utf8'))
const routes = new Map([...redirects,...rewrites].map(({source,destination})=>[source,destination]))

async function listHtmlFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) => path.join(dir, entry.name));
}

function extractLinks(content) {
  const links = []
  for (const node of elements(parse(content))) {
    for (const key of ['href','src']) {
      const value = attr(node,key)
      if (value) links.push({attr:key,value})
    }
  }
  return links
}

function shouldCheck(value) {
  const lower = value.toLowerCase();
  return !(
    lower.startsWith('/_vercel/') || lower.startsWith('data:') || lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('#') ||
    lower.startsWith('javascript:')
  );
}

function resolveTarget(htmlPath, value) {
  const [withoutQuery] = value.split('#');
  const [cleanValue] = withoutQuery.split('?');
  if (!cleanValue) {
    return null;
  }
  if (cleanValue.startsWith('/')) {
    return path.join(PUBLIC_DIR, routes.get(cleanValue) || cleanValue);
  }
  const baseDir = path.dirname(htmlPath);
  return path.resolve(baseDir, cleanValue);
}

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function checkHtmlFile(htmlPath) {
  const content = await fs.readFile(htmlPath, 'utf8');
  const links = extractLinks(content);
  const missing = [];

  for (const { attr, value } of links) {
    if (!shouldCheck(value)) continue;
    const targetPath = resolveTarget(htmlPath, value);
    if (!targetPath) continue;
    const exists = await fileExists(targetPath) || (!path.extname(targetPath) && await fileExists(targetPath + ".html"));
    if (!exists) {
      missing.push({ attr, value });
    }
  }

  return missing;
}

async function main() {
  try {
    const htmlFiles = await listHtmlFiles(PUBLIC_DIR);
    let hasErrors = false;

    for (const htmlFile of htmlFiles) {
      const missingLinks = await checkHtmlFile(htmlFile);
      if (missingLinks.length === 0) {
        continue;
      }
      hasErrors = true;
      const relativeHtml = path.relative(process.cwd(), htmlFile);
      console.log(relativeHtml);
      for (const { attr, value } of missingLinks) {
        console.log(`  ${attr}="${value}" -> NOT FOUND`);
      }
    }

    if (!hasErrors) {
      console.log('All links OK');
    }

    process.exit(hasErrors ? 1 : 0);
  } catch (error) {
    console.error('Error while checking links:', error.message);
    process.exit(1);
  }
}

main();
