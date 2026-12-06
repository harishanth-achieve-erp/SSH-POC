import fs from 'fs';
import SftpClient from 'ssh2-sftp-client';

// read .env
process.loadEnvFile();

const DOWNLOADS = 'node-server/downloads';

const bank = {
  host: process.env.SFTP_HOST,
  port: process.env.SFTP_PORT,
  username: process.env.SFTP_USERNAME,
  password: process.env.SFTP_PASSWORD,
};

const sftp = new SftpClient();

try {
  // connect bank
  console.log('Connecting to bank...');
  await sftp.connect(bank);
  console.log('Connected');

  // list files
  const files = await sftp.list('/');
  console.log('Files found:', files.length);

  // create downloads folder
  if (!fs.existsSync(DOWNLOADS)) {
    fs.mkdirSync(DOWNLOADS);
  }

  // download each file
  for (const file of files) {
    const localPath = DOWNLOADS + '/' + file.name;

    if (fs.existsSync(localPath)) {
      console.log('Skip:', file.name);
    } else {
      await sftp.get('/' + file.name, localPath);
      console.log('Downloaded:', file.name);
    }
  }
} catch (error) {
  // show error
  if (error.code === 'ECONNREFUSED') {
    console.log('Error: Bank server is not running');
  } else {
    console.log('Error:', error.message);
  }
} finally {
  // close connection
  await sftp.end();
  console.log('Connection closed');
}
