import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { filename } from './filename.ts';

test('filename keeps a bare name and strips a CMS path', () => {
	assert.equal(filename('enigma-04.jpg'), 'enigma-04.jpg');
	assert.equal(filename('/src/assets/projects/enigma/enigma-04.jpg'), 'enigma-04.jpg');
	assert.equal(filename('src/assets/about/about-01.jpg?x=1'), 'about-01.jpg');
	assert.equal(filename(''), undefined);
	assert.equal(filename(undefined), undefined);
});

test('editorial workflow is on and main is not the publish mode', () => {
	const config = readFileSync('public/admin/config.yml', 'utf8');
	assert.match(config, /^publish_mode:\s*editorial_workflow\s*$/m);
	assert.match(config, /name:\s*github/);
	assert.match(config, /repo:\s*liquidsurfer\/jesselliot/);
	assert.match(config, /branch:\s*main/);
	assert.doesNotMatch(config, /publish_mode:\s*simple/);
});

test('the existing placeholders are still the editable headings', () => {
	const contact = readFileSync('src/content/pages/contact.md', 'utf8');
	const projects = readFileSync('src/content/pages/projects-index.md', 'utf8');
	assert.match(contact, /heading:\s*"\[TO WRITE\]"/);
	assert.match(projects, /heading:\s*"\[TO WRITE\]"/);
});
