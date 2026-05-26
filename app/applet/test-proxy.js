const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
app.use('/api', createProxyMiddleware({
  target: 'http://example.com',
  pathRewrite: (path, req) => {
    console.log("path is:", path);
    return path.replace(/^\/api/, '');
  }
}));

app.listen(8081, () => {
    console.log("listening 8081");
    // Trigger request
    import('node:http').then(http => {
       http.get('http://localhost:8081/api/test', (res) => {
           console.log(res.statusCode);
           process.exit(0);
       });
    });
});
