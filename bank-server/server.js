import fs from 'fs';
import path from 'path';
import ssh2 from 'ssh2';

const STATUS = ssh2.utils.sftp.STATUS_CODE;
const REPORTS = 'bank-server/reports';


// create server key
if (!fs.existsSync('bank-server/host_key')) {
  const keys = ssh2.utils.generateKeyPairSync('ed25519');
  fs.writeFileSync('bank-server/host_key', keys.private);
}
const hostKey = fs.readFileSync('bank-server/host_key');

// file details
function getInfo(filePath) {
  const stats = fs.statSync(filePath);
  return {
    mode: stats.mode,
    size: stats.size,
    uid: 0,
    gid: 0,
    atime: stats.atime,
    mtime: stats.mtime,
  };
}

// is report file
function isReport(name) {
  const files = fs.readdirSync(REPORTS);
  return files.includes(name);
}

function handleSftp(sftp) {
  let listSent = false;

  // current folder
  sftp.on('REALPATH', function (reqid) {
    sftp.name(reqid, [{ filename: '/', longname: '/', attrs: {} }]);
  });

  // file details
  function sendInfo(reqid, requestPath) {
    const name = path.basename(requestPath);
    if (name === '' || name === '.') {
      sftp.attrs(reqid, getInfo(REPORTS));
    } else if (isReport(name)) {
      sftp.attrs(reqid, getInfo(REPORTS + '/' + name));
    } else {
      sftp.status(reqid, STATUS.NO_SUCH_FILE);
    }
  }
  sftp.on('STAT', sendInfo);
  sftp.on('LSTAT', sendInfo);

  // open folder
  sftp.on('OPENDIR', function (reqid) {
    listSent = false;
    sftp.handle(reqid, Buffer.from('/'));
  });

  // list files
  sftp.on('READDIR', function (reqid) {
    if (listSent) {
      sftp.status(reqid, STATUS.EOF);
      return;
    }

    const list = [];
    const files = fs.readdirSync(REPORTS);
    for (const name of files) {
      const info = getInfo(REPORTS + '/' + name);
      list.push({
        filename: name,
        longname: '-r--r--r-- 1 bank bank ' + info.size + ' ' + name,
        attrs: info,
      });
    }

    listSent = true;
    sftp.name(reqid, list);
  });

  // open file
  sftp.on('OPEN', function (reqid, requestPath, flags) {
    const name = path.basename(requestPath);
    const mode = ssh2.utils.sftp.flagsToString(flags);

    if (mode !== 'r') {
      sftp.status(reqid, STATUS.PERMISSION_DENIED);
    } else if (isReport(name)) {
      console.log('Downloading:', name);
      sftp.handle(reqid, Buffer.from(name));
    } else {
      sftp.status(reqid, STATUS.NO_SUCH_FILE);
    }
  });

  // send file data
  sftp.on('READ', function (reqid, handle, offset, length) {
    const data = fs.readFileSync(REPORTS + '/' + handle.toString());
    if (offset >= data.length) {
      sftp.status(reqid, STATUS.EOF);
    } else {
      sftp.data(reqid, data.subarray(offset, offset + length));
    }
  });

  // open file details
  sftp.on('FSTAT', function (reqid, handle) {
    sftp.attrs(reqid, getInfo(REPORTS + '/' + handle.toString()));
  });

  // close file
  sftp.on('CLOSE', function (reqid) {
    sftp.status(reqid, STATUS.OK);
  });

  // client said bye
  sftp.on('end', function () {
    sftp.end();
  });
}

const server = new ssh2.Server({ hostKeys: [hostKey] }, function (client) {
  console.log('Client connected');

  // check password
  client.on('authentication', function (ctx) {
    if (ctx.method === 'password' && ctx.username === 'bankuser' && ctx.password === 'bank123') {
      console.log('Login OK');
      ctx.accept();
    } else {
      ctx.reject(['password']);
    }
  });

  // start sftp
  client.on('session', function (accept) {
    const session = accept();
    session.on('sftp', function (accept) {
      const sftp = accept();
      handleSftp(sftp);
    });
  });

  client.on('close', function () {
    console.log('Client disconnected');
  });

  client.on('error', function (error) {
    if (error.code !== 'ECONNRESET') {
      console.log('Error:', error.message);
    }
  });
});


server.listen(2222, '127.0.0.1', function () {
  console.log('Bank server running on port 2222');
});