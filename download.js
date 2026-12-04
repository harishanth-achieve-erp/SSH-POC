import SftpClient from "ssh2-sftp-client";

//read envv
process.loadEnvFile();

const server = {
host: process.env.SFTP_HOST,
  port: process.env.SFTP_PORT,
  username: process.env.SFTP_USERNAME,
  password: process.env.SFTP_PASSWORD,
};

const sftp = new SftpClient();

try {
    //connect
    console.log("Connecting to SFTP server...");
    await sftp.connect(server);
    console.log("Connected to SFTP server.");

    //check the file
    const files = await sftp.list('/');
    console.log('files are in the server');
    for (const file of files){
        console.log('',file.name);
    }

    //download the file
    await sftp.get('/readme.txt', './readme.txt');
    console.log('Downloaded readme.txt');

}catch(err){
    console.log('Error:', error.message);
}finally {
  await sftp.end();
  console.log('Connection closed');
}
