<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Products and services of the sales portal, for the mobile app (read-only, see routes/api.php). */
class ItemController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $types = config('portals.sales.item_types');
        $search = trim((string) $request->query('search'));
        $type = $request->query('type');

        return response()->json(
            Product::query()
                ->whereIn('type', $types)
                ->when(in_array($type, $types, true), fn ($q) => $q->where('type', $type))
                ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                    ->where('name', 'like', "%$search%")
                    ->orWhere('sku', 'like', "%$search%")))
                ->orderBy('name')
                ->paginate(30)
                ->withQueryString()
        );
    }
}
