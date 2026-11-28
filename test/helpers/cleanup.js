// Stop a test server and remove its temporary data folder.
// Windows keeps a process's files (the SQLite database) locked until the process has fully exited,
// so wait for the exit, then retry the delete a few times. Clean-up never fails a test run.
import fs from 'node:fs';

export async function stopAndClean(proc, dir) {
  if (proc && proc.exitCode === null && proc.signalCode === null) {
    const exited = new Promise((resolve) => proc.once('exit', resolve));
    proc.kill();
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 5000))]);
  }
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (e) {
    console.warn('(left temporary folder ' + dir + ': ' + e.code + ')');
  }
}
