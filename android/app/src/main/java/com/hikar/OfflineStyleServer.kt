package com.hikar

import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ConcurrentHashMap
import kotlin.concurrent.thread

/**
 * MapLibre Android offline downloads fetch the region style through the HTTP
 * file source. A localhost server gives that downloader a stable http URL for
 * the style JSON written into app storage.
 */
object OfflineStyleServer {
  const val PORT = 18765
  const val TOPO_PATH = "/hikar-offline-usgs-topo.json"
  const val SATELLITE_PATH = "/hikar-offline-satellite.json"

  private val styles = ConcurrentHashMap<String, String>()
  private var server: ServerSocket? = null

  fun topoUrl(): String = "http://127.0.0.1:$PORT$TOPO_PATH"

  fun satelliteUrl(): String = "http://127.0.0.1:$PORT$SATELLITE_PATH"

  @Synchronized
  fun serve(topoJson: String, satelliteJson: String) {
    styles[TOPO_PATH] = topoJson
    styles[SATELLITE_PATH] = satelliteJson
    if (server != null) {
      return
    }
    val socket = ServerSocket()
    socket.reuseAddress = true
    socket.bind(java.net.InetSocketAddress(InetAddress.getByName("127.0.0.1"), PORT))
    server = socket
    thread(name = "hikar-offline-style", isDaemon = true) {
      while (!socket.isClosed) {
        val client =
            try {
              socket.accept()
            } catch (_: Exception) {
              break
            }
        thread(name = "hikar-offline-style-client", isDaemon = true) {
          handle(client)
        }
      }
    }
  }

  private fun handle(client: Socket) {
    client.soTimeout = 4000
    try {
      client.use { socket ->
        val reader = BufferedReader(InputStreamReader(socket.getInputStream(), Charsets.US_ASCII))
        val requestLine = reader.readLine() ?: return
        while (true) {
          val header = reader.readLine() ?: break
          if (header.isEmpty()) {
            break
          }
        }
        val parts = requestLine.split(' ')
        val method = parts.getOrNull(0) ?: ""
        val rawPath = parts.getOrNull(1) ?: ""
        val path = rawPath.substringBefore('?')
        val body = styles[path]
        val output = socket.getOutputStream()
        if ((method == "GET" || method == "HEAD") && body != null) {
          val bytes = body.toByteArray(Charsets.UTF_8)
          val headerText =
              "HTTP/1.1 200 OK\r\n" +
                  "Content-Type: application/json; charset=utf-8\r\n" +
                  "Content-Length: ${bytes.size}\r\n" +
                  "Connection: close\r\n" +
                  "\r\n"
          output.write(headerText.toByteArray(Charsets.US_ASCII))
          if (method == "GET") {
            output.write(bytes)
          }
        } else {
          val message = "Not found"
          val bytes = message.toByteArray(Charsets.US_ASCII)
          val headerText =
              "HTTP/1.1 404 Not Found\r\n" +
                  "Content-Type: text/plain\r\n" +
                  "Content-Length: ${bytes.size}\r\n" +
                  "Connection: close\r\n" +
                  "\r\n"
          output.write(headerText.toByteArray(Charsets.US_ASCII))
          output.write(bytes)
        }
        output.flush()
      }
    } catch (_: Exception) {
      // The downloader can close the socket after reading the style.
    }
  }
}
