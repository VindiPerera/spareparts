<?php

namespace App\Http\Controllers;

use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Gives the address that phones on the same Wi-Fi / LAN can open, as a QR code.
 */
class PhoneAccessController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $url = $this->networkUrl($request);

        return response()->json([
            'url' => $url,
            'svg' => $url ? $this->qrSvg($url) : null,
            // While "npm run dev" runs, pages load scripts from localhost, which phones cannot reach.
            'vite_dev_server' => file_exists(public_path('hot')),
        ]);
    }

    /**
     * The address of this computer on the local network, or null when it cannot be found.
     */
    private function networkUrl(Request $request): ?string
    {
        if ($configured = config('app.lan_url')) {
            return rtrim($configured, '/');
        }

        // Already opened through the network address, so that address works for phones too.
        if (! $this->isLoopback($request->getHost())) {
            return $request->getSchemeAndHttpHost();
        }

        $ip = $this->detectLanIp();

        if (! $ip) {
            return null;
        }

        $port = $request->getPort();
        $defaultPort = $request->isSecure() ? 443 : 80;

        return $request->getScheme().'://'.$ip.($port && $port !== $defaultPort ? ':'.$port : '');
    }

    private function isLoopback(string $host): bool
    {
        return $host === 'localhost' || $host === '::1' || $host === '[::1]' || str_starts_with($host, '127.');
    }

    /**
     * Finds the IPv4 address of the network adapter that the computer uses for outgoing traffic.
     *
     * Connecting a UDP socket sends no packets; it only makes the OS pick the adapter. That
     * skips virtual adapters (VirtualBox, Hyper-V, WSL) that a hostname lookup can return.
     */
    private function detectLanIp(): ?string
    {
        $socket = @stream_socket_client('udp://8.8.8.8:53', $errorCode, $errorMessage, 1);

        if ($socket) {
            $local = stream_socket_get_name($socket, false);
            fclose($socket);
            $ip = $local ? substr($local, 0, strrpos($local, ':')) : null;

            if ($ip && $this->isPrivateIpv4($ip)) {
                return $ip;
            }
        }

        $candidates = array_values(array_filter(gethostbynamel(gethostname()) ?: [], $this->isPrivateIpv4(...)));
        usort($candidates, fn (string $a, string $b): int => str_starts_with($b, '192.168.') <=> str_starts_with($a, '192.168.'));

        return $candidates[0] ?? null;
    }

    private function isPrivateIpv4(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false
            && filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE) === false
            && ! str_starts_with($ip, '127.');
    }

    private function qrSvg(string $url): string
    {
        $writer = new Writer(new ImageRenderer(new RendererStyle(240, 1), new SvgImageBackEnd));

        // Drop the XML declaration so the markup can be placed straight into the page.
        return trim(preg_replace('/^<\?xml[^>]*\?>/', '', $writer->writeString($url)));
    }
}
