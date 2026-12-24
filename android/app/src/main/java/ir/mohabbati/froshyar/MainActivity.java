package ir.mohabbati.froshyar;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // پلاگین بومی ذخیره فایل در پوشه Download دستگاه (فاکتورها)
        registerPlugin(SaveFilePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
