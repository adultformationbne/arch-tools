import { openSync, closeSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * One test run at a time. Every file's cleanup() deletes all `test-%` rows in the shared
 * database, so two runs at once (say, from two terminals or agent sessions) delete each
 * other's data mid-test and fail with foreign key errors that look like real bugs.
 */
const LOCK = join(tmpdir(), 'arch-tools-tests.lock');

function isRunning(pid: number) {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}

export default function setup() {
	try {
		closeSync(openSync(LOCK, 'wx'));
	} catch {
		const pid = Number(readFileSync(LOCK, 'utf8'));
		if (pid && isRunning(pid)) {
			throw new Error(
				`Another test run (pid ${pid}) is using the shared test database. Wait for it to finish.`
			);
		}
		// Left behind by a run that was killed
	}
	writeFileSync(LOCK, String(process.pid));

	return () => {
		try {
			if (Number(readFileSync(LOCK, 'utf8')) === process.pid) unlinkSync(LOCK);
		} catch {
			// already gone
		}
	};
}
